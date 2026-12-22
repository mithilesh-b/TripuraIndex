"""Local collection and recovery without cloud keys. Run from backend/."""
import argparse
import json
import os


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["bootstrap", "enqueue", "work", "status"])
    parser.add_argument("--source", help="Source domain to limit discovery to")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--run", action="store_true", help="Also drain ready tasks after enqueueing")
    parser.add_argument("--max-tasks", type=int, default=100)
    parser.add_argument("--workers", type=int, default=2)
    args = parser.parse_args()
    from dotenv import load_dotenv
    load_dotenv()
    # Importing the application does not start its lifespan or its schedulers.
    from ..main import engine, SessionLocal
    from .. import models as M
    from .engine import IngestionService
    from . import models as I
    M.Base.metadata.create_all(engine)
    service = IngestionService(SessionLocal)
    service.seed_sources()
    ids = None
    if args.source:
        with SessionLocal() as db:
            config = db.query(I.SourceConfig).filter_by(domain=args.source.removeprefix("www.")).first()
            if not config:
                parser.error("Unknown registered source domain")
            ids = [config.source_id]
    if args.command in ("bootstrap", "enqueue"):
        queued = service.enqueue_due(source_ids=ids, force=args.force)
        print(json.dumps({"queued": len(queued), "task_ids": queued}), flush=True)
    if args.command == "work" or args.run:
        for result in service.run_pending(max(1, min(args.max_tasks, 2000)), max(1, min(args.workers, 4))):
            print(json.dumps(result), flush=True)
    with SessionLocal() as db:
        from sqlalchemy import func
        print(json.dumps({"items": db.query(I.Item).count(), "revisions": db.query(I.Revision).count(),
              "tasks": dict(db.query(I.Task.state, func.count(I.Task.id)).group_by(I.Task.state).all())}), flush=True)


if __name__ == "__main__":
    main()
