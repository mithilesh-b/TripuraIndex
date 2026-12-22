"""Inngest schedules + transactional outbox. No Redis or second queue is required."""
import asyncio
import datetime as dt
import logging
import os
from urllib.parse import urlsplit
from sqlalchemy import or_
from . import models as I
from .engine import RetryTask
from .repository import write_session, utcnow, aware


def enabled():
    return os.getenv("ENABLE_INNGEST", "false").lower() == "true"


class InngestIntegration:
    def __init__(self, service):
        self.service = service
        self.client = None
        self.functions = []

    def configure(self, app, maintenance):
        if not enabled():
            return
        import inngest
        import inngest.fast_api
        development = os.getenv("INNGEST_DEV", "false").lower() in ("1", "true")
        if development and os.getenv("ENVIRONMENT", "development").lower() == "production":
            raise RuntimeError("INNGEST_DEV must not be enabled in production")
        if not development and not (os.getenv("INNGEST_EVENT_KEY") and os.getenv("INNGEST_SIGNING_KEY")):
            raise RuntimeError("ENABLE_INNGEST requires INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY")
        client = self.client = inngest.Inngest(app_id=os.getenv("INNGEST_APP_ID", "tripura-index"), is_production=not development, logger=logging.getLogger("tripura.ingestion"))

        async def in_thread(fn, *args):
            return await asyncio.to_thread(fn, *args)

        @client.create_function(fn_id="ingestion-dispatch", trigger=inngest.TriggerCron(cron="*/5 * * * *"), retries=4, concurrency=[inngest.Concurrency(limit=1)])
        async def dispatch(ctx):
            await ctx.step.run("enqueue-due-sources", in_thread, self.service.enqueue_due)
            return await ctx.step.run("publish-outbox", in_thread, self.publish_pending)

        async def run_task(task_id):
            try:
                return await asyncio.to_thread(self.service.execute, task_id)
            except RetryTask as exc:
                raise inngest.RetryAfterError(str(exc), retry_after=dt.timedelta(seconds=exc.delay))

        @client.create_function(fn_id="ingestion-execute", trigger=inngest.TriggerEvent(event="tripura/ingestion.execute"), retries=4,
            concurrency=[inngest.Concurrency(limit=4), inngest.Concurrency(limit=1, key="event.data.domain")])
        async def execute(ctx):
            result = await ctx.step.run("process-resource", run_task, ctx.event.data["task_id"])
            await ctx.step.run("publish-discovered-documents", in_thread, self.publish_pending)
            return result

        @client.create_function(fn_id="ingestion-maintenance", trigger=inngest.TriggerCron(cron="0 1 * * *"), retries=3, concurrency=[inngest.Concurrency(limit=1)])
        async def maintain(ctx):
            return await ctx.step.run("expire-and-sync", in_thread, maintenance)

        self.functions = [dispatch, execute, maintain]
        # The SDK verifies Inngest request signatures in production.
        inngest.fast_api.serve(app, client, self.functions)

    def publish_pending(self):
        if self.client is None:
            return {"published": 0, "mode": "waiting_for_configuration"}
        import inngest
        from ..models import uid
        owner, now = uid(), utcnow()
        with write_session(self.service.sessions) as db:
            lease = db.get(I.Lease, "outbox-publisher")
            if lease and aware(lease.expires_at) > now:
                return {"published": 0, "mode": "publisher_busy"}
            if lease:
                lease.owner, lease.expires_at = owner, now+dt.timedelta(minutes=5)
            else:
                db.add(I.Lease(name="outbox-publisher", owner=owner, expires_at=now+dt.timedelta(minutes=5)))
            tasks = db.query(I.Task).filter(I.Task.available_at <= now,
                or_((I.Task.state.in_(["pending", "retry"])) & or_(I.Task.delivered_at == None, I.Task.delivered_at < now-dt.timedelta(hours=1)),
                    (I.Task.state == "running") & (I.Task.lease_until < now))).order_by(I.Task.created_at).limit(100).all()
            events = []
            for task in tasks:
                # Rescue abandoned runs with a new delivery generation. Failed sends
                # retain their original event ID so an acknowledged-but-lost send
                # can be safely repeated.
                if task.delivered_at:
                    task.delivery_generation += 1
                    task.delivered_at = None
                resource = db.get(I.Resource, task.resource_id)
                events.append((task.id, task.delivery_generation, inngest.Event(
                    id=f"ingestion:{task.id}:{task.delivery_generation}", name="tripura/ingestion.execute",
                    data={"task_id": task.id, "domain": urlsplit(resource.url).hostname})))
        try:
            if events:
                self.client.send_sync([entry[2] for entry in events])
                with write_session(self.service.sessions) as db:
                    for task_id, generation, _ in events:
                        task = db.get(I.Task, task_id)
                        if task.delivery_generation == generation:
                            task.delivered_at = utcnow()
            return {"published": len(events), "mode": "inngest"}
        finally:
            with write_session(self.service.sessions) as db:
                lease = db.get(I.Lease, "outbox-publisher")
                if lease and lease.owner == owner:
                    db.delete(lease)
