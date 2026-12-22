"""Select one cloud orchestrator; local DB workers remain the keyless fallback."""
import asyncio
import json
import os
from urllib.parse import urlsplit
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import or_
from .workflows import InngestIntegration
from .engine import RetryTask
from .fetcher import public_url
from .identity import fingerprint
from .repository import write_session, utcnow, aware
from . import models as I
import datetime as dt


class TaskRequest(BaseModel):
    task_id: str = Field(min_length=1, max_length=80)


class CloudIntegration(InngestIntegration):
    def __init__(self, service):
        super().__init__(service)
        self.mode = 'local_queue'
        self.qstash = None
        self.receiver = None
        self.callback_base = ''

    def configure(self, app, maintenance):
        mode = os.getenv('INGESTION_ENGINE', 'auto').lower()
        if mode not in ('auto', 'qstash', 'inngest', 'local'):
            raise RuntimeError('INGESTION_ENGINE must be auto, qstash, inngest or local')
        wants_qstash = mode == 'qstash' or (mode == 'auto' and os.getenv('ENABLE_QSTASH', 'false').lower() == 'true')
        if not wants_qstash:
            if mode == 'inngest' and os.getenv('ENABLE_INNGEST', 'false').lower() != 'true':
                raise RuntimeError('Inngest mode requires ENABLE_INNGEST=true')
            if mode != 'local':
                super().configure(app, maintenance)
                if self.client is not None: self.mode = 'inngest'
            return
        names = ('QSTASH_TOKEN', 'QSTASH_CURRENT_SIGNING_KEY', 'QSTASH_NEXT_SIGNING_KEY')
        if not all(os.getenv(name) for name in names):
            if mode == 'qstash': raise RuntimeError('QStash credentials are incomplete')
            return
        from qstash import QStash, Receiver
        self.qstash = QStash(os.environ['QSTASH_TOKEN'], base_url=os.getenv('QSTASH_URL') or None, retry=False)
        self.receiver = Receiver(current_signing_key=os.environ[names[1]], next_signing_key=os.environ[names[2]])
        self.callback_base = os.getenv('QSTASH_CALLBACK_BASE_URL', '').strip().rstrip('/')
        if self.callback_base:
            parts = urlsplit(self.callback_base)
            if parts.scheme != 'https' or not parts.hostname or parts.path or parts.query or parts.fragment or parts.username or parts.password:
                raise RuntimeError('QSTASH_CALLBACK_BASE_URL must be an HTTPS origin without a path')
            self.client, self.mode = self.qstash, 'qstash'
        elif mode == 'qstash':
            raise RuntimeError('QSTASH_CALLBACK_BASE_URL is required for qstash mode')
        router = APIRouter(prefix='/api/internal/qstash', tags=['qstash'])

        async def verified(request):
            if not self.callback_base:
                raise HTTPException(503, 'Public QStash callback URL is not configured')
            body = await request.body()
            if len(body) > 4096:
                raise HTTPException(413, 'Callback payload is too large')
            try:
                # Use the configured external URL, not proxy-controlled headers.
                self.receiver.verify(signature=request.headers.get('Upstash-Signature', ''),
                    body=body.decode('utf-8'), url=self.callback_base+request.url.path)
            except Exception:
                raise HTTPException(401, 'Invalid QStash signature')
            return body

        @router.post('/dispatch')
        async def dispatch(request: Request):
            await verified(request)
            queued = await asyncio.to_thread(self.service.enqueue_due)
            try:
                published = await asyncio.to_thread(self.publish_pending)
            except Exception:
                raise HTTPException(503, 'QStash publication unavailable; outbox retained')
            return {'queued': len(queued), **published}

        @router.post('/execute')
        async def execute(request: Request):
            body = await verified(request)
            try:
                task = TaskRequest.model_validate_json(body)
            except ValueError:
                raise HTTPException(422, 'Invalid callback task')
            try:
                result = await asyncio.to_thread(self.service.execute, task.task_id)
                if result is None: raise HTTPException(404, 'Task not found')
                await asyncio.to_thread(self.publish_pending)
                return result
            except RetryTask as exc:
                raise HTTPException(503, 'Task is waiting for retry', headers={'Retry-After': str(exc.delay)})
            except HTTPException:
                raise
            except Exception:
                raise HTTPException(503, 'Worker unavailable; task retained')

        @router.post('/maintenance')
        async def maintain(request: Request):
            await verified(request)
            return await asyncio.to_thread(maintenance)

        app.include_router(router)

    def status(self):
        return {'qstash_configured': self.qstash is not None,
                'qstash_enabled': self.mode == 'qstash',
                'qstash_callback_configured': bool(self.callback_base),
                'cloud_pending': 'public_https_backend_url' if self.qstash and not self.callback_base else None}

    def sync_schedules(self):
        if self.mode != 'qstash':
            raise ValueError('Configure a public HTTPS backend URL before syncing QStash schedules')
        parts = urlsplit(self.callback_base)
        public_url(self.callback_base, [parts.hostname])
        # Stable schedule IDs make repeated setup an update, not another cron.
        prefix = 'tripura-index-'+fingerprint(self.callback_base)[:12]
        result = {}
        for name, cron in (('dispatch', '*/5 * * * *'), ('maintenance', '0 1 * * *')):
            result[name] = self.qstash.schedule.create(destination=self.callback_base+'/api/internal/qstash/'+name,
                schedule_id=prefix+'-'+name, cron=cron, retries=3, timeout='60s',
                body='{}', content_type='application/json')
        return {'mode': 'qstash', 'schedules': result}

    def publish_pending(self):
        if self.mode != 'qstash':
            return super().publish_pending()
        from ..models import uid
        owner, now = uid(), utcnow()
        with write_session(self.service.sessions) as db:
            lease = db.get(I.Lease, 'outbox-publisher')
            if lease and aware(lease.expires_at) > now:
                return {'published': 0, 'mode': 'publisher_busy'}
            if lease: lease.owner, lease.expires_at = owner, now+dt.timedelta(minutes=5)
            else: db.add(I.Lease(name='outbox-publisher', owner=owner, expires_at=now+dt.timedelta(minutes=5)))
            tasks = db.query(I.Task).filter(I.Task.available_at <= now,
                or_((I.Task.state.in_(['pending','retry'])) & or_(I.Task.delivered_at == None, I.Task.delivered_at < now-dt.timedelta(minutes=15)),
                    (I.Task.state == 'running') & (I.Task.lease_until < now))).order_by(I.Task.created_at).limit(50).all()
            deliveries = []
            for task in tasks:
                if task.delivered_at:
                    task.delivery_generation += 1
                    task.delivered_at = None
                deliveries.append((task.id, task.delivery_generation))
        sent = 0
        try:
            for task_id, generation in deliveries:
                self.qstash.message.publish_json(url=self.callback_base+'/api/internal/qstash/execute',
                    body={'task_id': task_id}, deduplication_id=fingerprint([self.callback_base,task_id,generation]),
                    retries=3, retry_delay='60000', timeout='60s', label='tripura-ingestion')
                # Acknowledge each accepted message. A later failure leaves every
                # unsent task in the durable outbox with its original dedup ID.
                with write_session(self.service.sessions) as db:
                    task = db.get(I.Task, task_id)
                    if task and task.delivery_generation == generation: task.delivered_at = utcnow()
                sent += 1
            return {'published': sent, 'mode': 'qstash'}
        finally:
            with write_session(self.service.sessions) as db:
                lease = db.get(I.Lease, 'outbox-publisher')
                if lease and lease.owner == owner: db.delete(lease)
