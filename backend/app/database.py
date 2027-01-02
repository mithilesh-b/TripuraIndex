"""Database engine, session factory and schema maintenance."""
import os
from pathlib import Path

from dotenv import load_dotenv

# A plain "uvicorn app.main:app --reload" must use the same database as
# start.ps1 and the ingestion CLI. An explicit database selects an isolated
# environment (including tests), so do not mix in developer credentials.
if "DATABASE_URL" not in os.environ:
    load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker

DB_URL = (os.getenv("DATABASE_URL") or "").strip()
if not DB_URL:
    raise RuntimeError(
        "DATABASE_URL is required. Configure a PostgreSQL connection string "
        "(for example Neon) in backend/.env or the deployment environment."
    )
if DB_URL.startswith("postgres://"):
    DB_URL = DB_URL.replace("postgres://", "postgresql://", 1)
if DB_URL.startswith("sqlite") and os.getenv("ENVIRONMENT", "").strip().lower() not in ("test", "testing"):
    raise RuntimeError(
        "SQLite is supported only for the automated test suite. "
        "Set DATABASE_URL to a PostgreSQL connection string for local and deployed runtime."
    )

engine = create_engine(
    DB_URL,
    connect_args={"check_same_thread": False, "timeout": 30} if DB_URL.startswith("sqlite") else {
        "connect_timeout": 10, "keepalives": 1, "keepalives_idle": 30,
        "keepalives_interval": 10, "keepalives_count": 3,
    },
    pool_pre_ping=True,
    pool_recycle=300,
    pool_timeout=15,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _add_columns():
    insp = inspect(engine)
    wanted = {
        "districts": ["official_website VARCHAR", "updated_at DATETIME"],
        "news_articles": [
            "section VARCHAR", "publisher_section VARCHAR",
            "is_top BOOLEAN DEFAULT FALSE",
            "image_source VARCHAR", "image_alt_text VARCHAR",
            "image_status VARCHAR DEFAULT 'missing'",
            "image_permission_status VARCHAR DEFAULT 'metadata_only_link'",
            "translation_status VARCHAR DEFAULT 'pending'",
            "translation_updated_at DATETIME",
        ],
        "job_vacancies": ["title_bn VARCHAR", "translation_status VARCHAR DEFAULT 'pending'"],
        "advertisements": ["title_bn VARCHAR", "translation_status VARCHAR DEFAULT 'pending'"],
        "education_updates": ["title_bn VARCHAR", "translation_status VARCHAR DEFAULT 'pending'", "district_id VARCHAR"],
        "government_schemes": ["title_bn VARCHAR", "translation_status VARCHAR DEFAULT 'pending'", "district_id VARCHAR"],
        "users": [
            "auth_provider VARCHAR DEFAULT 'local'", "provider_id VARCHAR",
            "email_verified BOOLEAN DEFAULT FALSE", "avatar_url VARCHAR",
        ],
        "password_reset_tokens": ["kind VARCHAR DEFAULT 'reset'"],
    }
    with engine.begin() as c:
        for tbl, cols in wanted.items():
            if not insp.has_table(tbl):
                continue
            existing = {x["name"] for x in insp.get_columns(tbl)}
            for col in cols:
                if col.split()[0] not in existing:
                    try:
                        c.execute(text(f"ALTER TABLE {tbl} ADD COLUMN {col}"))
                    except Exception:
                        pass
        try:
            c.execute(text("CREATE INDEX IF NOT EXISTS ix_news_articles_section ON news_articles (section)"))
        except Exception:
            pass
        # Restaurant module removed per product decision (v2): drop its tables/caches if present
        for t in ["businesses", "menu_items", "business_claims"]:
            try:
                c.execute(text(f"DROP TABLE IF EXISTS {t}"))
            except Exception:
                pass


def init_schema():
    from . import models as M
    M.Base.metadata.create_all(engine)
    _add_columns()
