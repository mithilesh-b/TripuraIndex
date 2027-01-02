"""Authenticated administration; source content is read via the existing public APIs."""
import importlib.util
import os
import re
from typing import Literal
from urllib.parse import urlsplit
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func
from .. import models as M
from . import models as I
from .engine import serialise
from .identity import canonical_url
from .repository import write_session


class QueueRequest(BaseModel):
    source_ids: list[str] | None = Field(default=None, max_length=50)
    force: bool = False


class SourcePatch(BaseModel):
    enabled: bool | None = None
    interval_minutes: int | None = Field(default=None, ge=30, le=10080)
    adapter: Literal["auto", "html", "rss", "json", "browser", "tinyfish"] | None = None
    start_urls: list[str] | None = Field(default=None, min_length=1, max_length=5)
    extra_hosts: list[str] | None = Field(default=None, max_length=30)
    max_items: int | None = Field(default=None, ge=1, le=100)
    max_pages: int | None = Field(default=None, ge=1, le=5)
    official: bool | None = None


def make_router(service, integration, admin_dependency):
    router = APIRouter(prefix="/api/admin/ingestion", tags=["ingestion"], dependencies=[Depends(admin_dependency)])

    def db_session():
        db = service.sessions()
        try:
            yield db
        finally:
            db.close()

    def dispatch(background_tasks):
        if integration.client is not None:
            try:
                return integration.publish_pending()
            except Exception:
                # The durable outbox remains pending when event delivery fails.
                return {"published": 0, "mode": "outbox_pending", "error": "Inngest delivery failed; queued tasks have been retained"}
        if os.getenv("INGESTION_LOCAL_WORKER", "false").lower() == "true":
            background_tasks.add_task(service.run_pending, 50, 2)
            return {"published": 0, "mode": "local_background"}
        from ..utils.runtime import scheduler_enabled
        return {"published": 0, "mode": "local_scheduler" if scheduler_enabled() else "waiting_for_configuration"}

    @router.get("/status")
    def status(request: Request, db=Depends(db_session)):
        scheduler = getattr(request.app.state, "scheduler", None)
        cloud = integration.status() if hasattr(integration, 'status') else {}
        required = ('QSTASH_TOKEN', 'QSTASH_CURRENT_SIGNING_KEY', 'QSTASH_NEXT_SIGNING_KEY', 'QSTASH_CALLBACK_BASE_URL') if cloud.get('qstash_configured') else ('INNGEST_EVENT_KEY', 'INNGEST_SIGNING_KEY')
        return {
            "engine": getattr(integration, 'mode', "inngest" if integration.client is not None else "local_queue"),
            "inngest_enabled": getattr(integration, 'mode', 'inngest') == 'inngest' and integration.client is not None,
            "scheduler_running": bool(scheduler and scheduler.running),
            "local_worker_enabled": os.getenv("INGESTION_LOCAL_WORKER", "false").lower() == "true",
            **cloud,
            "redis_configured": bool(os.getenv('UPSTASH_REDIS_REST_URL') and os.getenv('UPSTASH_REDIS_REST_TOKEN')),
            "tinyfish_configured": bool(os.getenv('TINYFISH_API_KEY')),
            "tinyfish_enabled": os.getenv('TINYFISH_ENABLED', 'false').lower() == 'true',
            "database": service.sessions.kw['bind'].dialect.name,
            "missing_keys": [name for name in required if not os.getenv(name)],
            "browser_installed": importlib.util.find_spec("playwright") is not None,
            "browser_enabled": os.getenv("INGESTION_JS_ENABLED", "false").lower() == "true",
            "sources": db.query(I.SourceConfig).count(), "items": db.query(I.Item).count(),
            "revisions": db.query(I.Revision).count(),
            "review_observations": db.query(I.Observation).filter_by(review_required=True).count(),
            "tasks": dict(db.query(I.Task.state, func.count(I.Task.id)).group_by(I.Task.state).all()),
            "recent_tasks": [serialise(task) for task in db.query(I.Task).order_by(I.Task.created_at.desc()).limit(20)],
        }

    @router.post('/cloud/sync')
    def sync_cloud():
        if not hasattr(integration, 'sync_schedules'):
            raise HTTPException(409, 'QStash is not selected')
        try:
            return integration.sync_schedules()
        except ValueError as exc:
            raise HTTPException(409, str(exc))
        except Exception:
            raise HTTPException(503, 'Cloud schedule setup failed; verify provider configuration')

    @router.get("/sources")
    def sources(db=Depends(db_session)):
        result = []
        for config in db.query(I.SourceConfig).order_by(I.SourceConfig.domain).all():
            source = db.get(M.Source, config.source_id)
            resource = db.query(I.Resource).filter_by(source_id=source.id).order_by(I.Resource.last_checked_at.desc().nullslast()).first()
            task_states = dict(db.query(I.Task.state, func.count(I.Task.id)).filter(I.Task.source_id == source.id).group_by(I.Task.state).all())
            last_failure = db.query(I.Task).filter(I.Task.source_id == source.id, I.Task.error != None).order_by(I.Task.created_at.desc()).first()
            result.append({**serialise(source), "domain": config.domain, "settings": config.settings,
                "next_scan_at": config.next_scan_at.isoformat() if config.next_scan_at else None,
                "task_states": task_states, "last_error": last_failure.error if last_failure else None,
                "items": db.query(I.Attribution.item_id).filter_by(source_id=source.id).distinct().count(),
                "resources": db.query(I.Resource).filter_by(source_id=source.id).count(),
                "latest_resource": serialise(resource) if resource else None})
        return result

    @router.patch("/sources/{source_id}")
    def update_source(source_id: str, patch: SourcePatch):
        with write_session(service.sessions) as db:
            config = db.get(I.SourceConfig, source_id)
            source = db.get(M.Source, source_id)
            if not config or not source:
                raise HTTPException(404, "Ingestion source not found")
            changes = patch.model_dump(exclude_none=True)
            if "enabled" in changes:
                source.enabled = changes.pop("enabled")
            if "interval_minutes" in changes:
                source.interval_minutes = changes["interval_minutes"]
            settings = {**config.settings, **changes}
            if any(not re.fullmatch(r"[a-zA-Z0-9.-]{1,253}", host) or host.startswith(".") for host in settings.get("extra_hosts", [])):
                raise HTTPException(400, "Use exact public hostnames in extra_hosts")
            from .fetcher import host_allowed
            try:
                urls = [canonical_url(url) for url in settings["start_urls"]]
            except ValueError:
                raise HTTPException(400, "Invalid public HTTP(S) listing URL")
            if any(not host_allowed(urlsplit(url).hostname, service.allowed_hosts(settings)) for url in urls):
                raise HTTPException(400, "Listing URL must belong to an allowed source host")
            settings["start_urls"] = urls
            config.settings = settings
        return {"ok": True, "source_id": source_id}

    @router.post("/enqueue", status_code=202)
    def enqueue(request: QueueRequest, background_tasks: BackgroundTasks, db=Depends(db_session)):
        if request.source_ids is not None:
            known = {row[0] for row in db.query(I.SourceConfig.source_id).all()}
            if not set(request.source_ids) <= known:
                raise HTTPException(404, "Unknown ingestion source")
        # Release the read transaction before opening the serialized write session.
        db.rollback()
        ids = service.enqueue_due(source_ids=request.source_ids, force=request.force)
        return {"queued": len(ids), "task_ids": ids, **dispatch(background_tasks)}

    @router.get("/tasks")
    def tasks(state: str | None = None, limit: int = Query(50, ge=1, le=200), db=Depends(db_session)):
        query = db.query(I.Task)
        if state:
            query = query.filter_by(state=state)
        return [serialise(task) for task in query.order_by(I.Task.created_at.desc()).limit(limit)]

    @router.post("/tasks/{task_id}/retry", status_code=202)
    def retry(task_id: str, background_tasks: BackgroundTasks):
        try:
            service.retry(task_id)
        except ValueError as exc:
            raise HTTPException(409, str(exc))
        return {"task_id": task_id, **dispatch(background_tasks)}

    @router.get("/resources")
    def resources(source_id: str | None = None, limit: int = Query(50, ge=1, le=200), db=Depends(db_session)):
        query = db.query(I.Resource)
        if source_id:
            query = query.filter_by(source_id=source_id)
        return [serialise(row) for row in query.order_by(I.Resource.last_checked_at.desc().nullslast()).limit(limit)]

    @router.get("/items")
    def items(kind: Literal["news", "job", "education", "scheme", "tourism"] | None = None, limit: int = Query(50, ge=1, le=200), db=Depends(db_session)):
        query = db.query(I.Item)
        if kind:
            query = query.filter_by(kind=kind)
        return [serialise(row) for row in query.order_by(I.Item.last_seen_at.desc()).limit(limit)]

    @router.get("/items/{item_id}/history")
    def history(item_id: str, limit: int = Query(50, ge=1, le=200), db=Depends(db_session)):
        if not db.get(I.Item, item_id):
            raise HTTPException(404, "Ingested item not found")
        return {"revisions": [serialise(row) for row in db.query(I.Revision).filter_by(item_id=item_id).order_by(I.Revision.version.desc()).limit(limit)],
                "sources": [serialise(row) for row in db.query(I.Attribution).filter_by(item_id=item_id).all()]}

    @router.get("/observations")
    def observations(review_required: bool = True, limit: int = Query(50, ge=1, le=200), db=Depends(db_session)):
        return [serialise(row) for row in db.query(I.Observation).filter_by(review_required=review_required).order_by(I.Observation.last_seen_at.desc()).limit(limit)]

    return router
