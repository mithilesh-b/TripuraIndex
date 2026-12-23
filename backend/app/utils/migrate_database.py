"""Copy a local SQLite snapshot to the configured PostgreSQL DB without deleting rows.

Run from backend/: python -m app.utils.migrate_database
Stop writers before copying. Repeating the command skips identical primary keys.
Conflicting existing rows abort the entire data transaction for explicit review.
"""
import datetime as dt
import json
import os
from pathlib import Path
from sqlalchemy import create_engine, select, func, inspect
from .. import models as M
from ..ingestion import models as I  # register additive ingestion tables


def comparable(value):
    if isinstance(value, dt.datetime):
        if value.tzinfo:
            value = value.astimezone(dt.timezone.utc).replace(tzinfo=None)
        return value.isoformat()
    return value


def copy_database(source_engine, target_engine):
    M.Base.metadata.create_all(target_engine)
    result, repairs = {}, []
    with source_engine.connect() as source, target_engine.begin() as target:
        source_tables=set(inspect(source).get_table_names())
        if target_engine.dialect.name == 'postgresql':
            from sqlalchemy import text
            target.execute(text('SELECT pg_advisory_xact_lock(684192730)'))
        for table in M.Base.metadata.sorted_tables:
            rows = [dict(row._mapping) for row in source.execute(select(table))] if table.name in source_tables else []
            # Old SQLite deployments did not enforce foreign keys. Preserve an
            # orphaned row by clearing only a nullable invalid relationship;
            # retain its original reference in an audit log. Never invent a user
            # or discard a required relationship to force the import through.
            for column in table.columns:
                for fk in column.foreign_keys:
                    if not rows: continue
                    parent_values = set(source.execute(select(fk.column)).scalars())
                    for row in rows:
                        value = row[column.name]
                        if value is not None and value not in parent_values:
                            if not column.nullable:
                                raise ValueError('Required parent is missing in '+table.name)
                            repairs.append({'table': table.name, 'row': [row[c.name] for c in table.primary_key],
                                'column': column.name, 'previous_parent': value})
                            row[column.name] = None
            existing = {tuple(row._mapping[c.name] for c in table.primary_key): dict(row._mapping)
                for row in target.execute(select(table))}
            pending = []
            for row in rows:
                key = tuple(row[c.name] for c in table.primary_key)
                if key in existing:
                    if any(comparable(existing[key].get(k)) != comparable(v) for k, v in row.items()):
                        raise ValueError('Existing rows differ in '+table.name+'; automatic overwrite refused')
                else:
                    pending.append(row)
            for index in range(0, len(pending), 100):
                target.execute(table.insert(), pending[index:index+100])
            total = target.execute(select(func.count()).select_from(table)).scalar_one()
            if total < len(rows):
                raise ValueError('Row count verification failed in '+table.name)
            result[table.name] = {'source': len(rows), 'inserted': len(pending), 'target': total}
        if repairs:
            from ..ingestion.identity import fingerprint
            audit_id = 'migration-'+fingerprint(repairs)[:48]
            if not target.execute(select(M.Log.id).where(M.Log.id == audit_id)).first():
                target.execute(M.Log.__table__.insert().values(id=audit_id, kind='database_migration',
                    message='Preserved orphaned rows by clearing invalid optional relationships',
                    meta={'repaired_optional_references': repairs}, created_at=M.now()))
    return result


def main():
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[2]/'.env')
    source = create_engine(os.getenv('MIGRATION_SOURCE_URL', 'sqlite:///./tripura_index.db'))
    target = create_engine(os.environ['DATABASE_URL'], connect_args={'connect_timeout': 15}, pool_pre_ping=True)
    if source.dialect.name != 'sqlite' or target.dialect.name != 'postgresql':
        raise SystemExit('This command expects a SQLite source and PostgreSQL target')
    try:
        results = copy_database(source, target)
        print(json.dumps({'ok': True, 'tables': results}), flush=True)
    except Exception as exc:
        # Do not render SQLAlchemy exception parameters: they can include private
        # record contents. The original SQLite DB is never modified.
        diag = getattr(getattr(exc, 'orig', None), 'diag', None)
        print(json.dumps({'ok': False, 'error_type': type(exc).__name__,
            'table': getattr(diag, 'table_name', None), 'constraint': getattr(diag, 'constraint_name', None),
            'column': getattr(diag, 'column_name', None), 'code': getattr(diag, 'sqlstate', None)}), flush=True)
        raise SystemExit(1)


if __name__ == '__main__':
    main()
