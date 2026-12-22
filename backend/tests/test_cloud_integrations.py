import base64
import hashlib
import json
import time
from types import SimpleNamespace
import httpx
import jwt
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from test_ingestion import setup, news_handler
from app import models as M
from app.cache import RedisCache
from app.ingestion import models as I
from app.ingestion.cloud import CloudIntegration
from app.ingestion.tinyfish import TinyFish
from app.ingestion.fetcher import PolicyBlocked
from app.ingestion.repository import write_session
from app.ingestion.repository import utcnow
import datetime as dt
from app.migrate_database import copy_database


KEY = 'test-signing-key-never-used-outside-fixtures'
NEXT_KEY = 'test-rotation-key-never-used-outside-fixtures'
BASE = 'https://backend.example'


def signature(path, body, *, key=KEY, expired=False):
    return jwt.encode({'iss': 'Upstash', 'sub': BASE+path, 'exp': time.time()+(-60 if expired else 60),
        'nbf': time.time()-120, 'body': base64.urlsafe_b64encode(hashlib.sha256(body.encode()).digest()).decode().rstrip('=')}, key, algorithm='HS256')


def cloud_app(service, monkeypatch, *, callback=BASE):
    monkeypatch.setenv('INGESTION_ENGINE', 'auto')
    monkeypatch.setenv('ENABLE_QSTASH', 'true')
    monkeypatch.setenv('QSTASH_TOKEN', 'test-token')
    monkeypatch.setenv('QSTASH_CURRENT_SIGNING_KEY', KEY)
    monkeypatch.setenv('QSTASH_NEXT_SIGNING_KEY', NEXT_KEY)
    monkeypatch.setenv('QSTASH_CALLBACK_BASE_URL', callback)
    integration = CloudIntegration(service)
    app = FastAPI(); integration.configure(app, lambda: {'ok': True})
    return app, integration


def test_qstash_falls_back_to_local_without_public_url(setup, monkeypatch):
    factory, make = setup
    service, _ = make(news_handler({}))
    app, integration = cloud_app(service, monkeypatch, callback='')
    assert integration.client is None and integration.mode == 'local_queue'
    assert integration.status()['cloud_pending'] == 'public_https_backend_url'
    with TestClient(app) as client:
        assert client.post('/api/internal/qstash/dispatch').status_code == 503
    with pytest.raises(ValueError): integration.sync_schedules()


@pytest.mark.parametrize('key', [KEY, NEXT_KEY])
def test_qstash_signature_verification_and_task_idempotency(setup, monkeypatch, key):
    factory, make = setup
    service, source = make(news_handler({}))
    task_id = service.enqueue_due()[0]
    app, integration = cloud_app(service, monkeypatch)
    monkeypatch.setattr(integration, 'publish_pending', lambda: {'published': 0})
    path = '/api/internal/qstash/execute'
    body = json.dumps({'task_id': task_id}, separators=(',', ':'))
    with TestClient(app) as client:
        assert client.post(path, content=body).status_code == 401
        assert client.post(path, content=body, headers={'Upstash-Signature': signature(path, body, expired=True)}).status_code == 401
        headers = {'Upstash-Signature': signature(path, body, key=key)}
        assert client.post(path, content=body+' ', headers=headers).status_code == 401
        response = client.post(path, content=body, headers=headers)
        assert response.status_code == 200 and response.json()['state'] == 'succeeded'
        # Redelivery of completed work must still acknowledge successfully when
        # all four slots are occupied by other tasks.
        with write_session(factory) as db:
            for i in range(4):
                resource=I.Resource(id='busy-resource-'+str(i),source_id=source,url='https://news.example/busy'+str(i),role='item')
                db.add(resource); db.flush()
                db.add(I.Task(dedup_key='busy-'+str(i),source_id=source,resource_id=resource.id,kind='document',state='running',lease_until=utcnow()+dt.timedelta(minutes=1)))
        assert client.post(path, content=body, headers=headers).json()['state'] == 'succeeded'
        assert client.post('/api/internal/qstash/maintenance', content=body, headers=headers).status_code == 401
    with factory() as db: assert db.get(I.Task, task_id).attempts == 1


def test_qstash_outbox_retains_failed_delivery_and_reuses_id(setup, monkeypatch):
    factory, make = setup
    service, _ = make(news_handler({})); service.enqueue_due()
    _, integration = cloud_app(service, monkeypatch)
    sent, fail = [], [True]
    def publish(**kwargs):
        sent.append(kwargs)
        if fail[0]: raise RuntimeError('network unavailable')
    integration.qstash = SimpleNamespace(message=SimpleNamespace(publish_json=publish))
    with pytest.raises(RuntimeError): integration.publish_pending()
    with factory() as db: assert db.query(I.Task).one().delivered_at is None
    fail[0] = False
    assert integration.publish_pending()['published'] == 1
    assert sent[0]['deduplication_id'] == sent[1]['deduplication_id']
    assert sent[1]['url'] == BASE+'/api/internal/qstash/execute'


def test_qstash_schedule_ids_are_stable(setup, monkeypatch):
    factory, make = setup
    service, _ = make(news_handler({}))
    _, integration = cloud_app(service, monkeypatch)
    calls = []
    integration.qstash = SimpleNamespace(schedule=SimpleNamespace(create=lambda **kwargs: calls.append(kwargs) or kwargs['schedule_id']))
    monkeypatch.setattr('app.ingestion.cloud.public_url', lambda *args: args[0])
    assert integration.sync_schedules() == integration.sync_schedules()
    assert len({c['schedule_id'] for c in calls}) == 2


def test_redis_cache_round_trip_namespace_and_failure(monkeypatch):
    monkeypatch.setenv('UPSTASH_REDIS_REST_URL', 'https://redis.example')
    monkeypatch.setenv('UPSTASH_REDIS_REST_TOKEN', 'test-secret')
    storage = {}
    def handler(request):
        assert request.headers['Authorization'] == 'Bearer test-secret'
        args = json.loads(request.content)
        if args[0] == 'SET': storage[args[1]] = args[2]; result = 'OK'
        else: result = storage.get(args[1])
        return httpx.Response(200, json={'result': result})
    client = httpx.Client(transport=httpx.MockTransport(handler)); cache = RedisCache(client=client)
    assert cache.set_json('counts', {'jobs': 3})
    assert cache.get_json('counts') == {'jobs': 3}
    monkeypatch.setenv('DATABASE_URL', 'sqlite:///another-test.db')
    assert cache.get_json('counts') is None
    broken = RedisCache(client=httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(503))))
    assert broken.get_json('counts') is None and not broken.set_json('counts', {})


def test_tinyfish_stream_and_persistent_budget(setup, monkeypatch):
    factory, _ = setup
    monkeypatch.setenv('TINYFISH_ENABLED', 'true')
    monkeypatch.setenv('TINYFISH_API_KEY', 'test-key')
    monkeypatch.setenv('TINYFISH_DAILY_LIMIT', '1')
    body = 'data: '+json.dumps({'type': 'COMPLETE', 'resultJson': {'items': [{'title': 'Official recruitment notice', 'url': 'https://news.example/notice.pdf'}]}})+'\n\n'
    def handler(request):
        assert request.headers['X-API-Key'] == 'test-key'
        assert json.loads(request.content)['browser_profile'] == 'lite'
        return httpx.Response(200, text=body)
    provider = TinyFish(factory, client=httpx.Client(transport=httpx.MockTransport(handler)))
    fetcher = SimpleNamespace(validate=lambda url: url, robots_allowed=lambda url: None)
    result = provider.listing('https://news.example/', fetcher)
    assert result[0]['url'].endswith('/notice.pdf')
    with pytest.raises(PolicyBlocked, match='daily'): provider.listing('https://news.example/', fetcher)


def test_database_copy_preserves_orphaned_optional_reference_and_is_repeatable(tmp_path):
    source = create_engine('sqlite:///'+str(tmp_path/'source.db'))
    target = create_engine('sqlite:///'+str(tmp_path/'target.db'))
    @event.listens_for(target, 'connect')
    def enforce(dbapi, _): dbapi.execute('PRAGMA foreign_keys=ON')
    # Older SQLite snapshots can predate newly added authentication tables.
    M.Base.metadata.create_all(source,tables=[M.User.__table__,M.NotificationSub.__table__])
    with source.begin() as db:
        db.execute(M.NotificationSub.__table__.insert().values(id='preference', user_id='missing-user', topics=['jobs']))
    first = copy_database(source, target)
    assert first['notification_preferences']['inserted'] == 1
    with target.connect() as db:
        assert db.execute(M.NotificationSub.__table__.select()).one().user_id is None
        assert db.execute(M.Log.__table__.select()).one().kind == 'database_migration'
    assert copy_database(source, target)['notification_preferences']['inserted'] == 0


def test_calendar_batches_database_reads_and_preserves_corrected_dates(setup):
    from app.main import recruitment_calendar
    factory, _ = setup
    day=dt.date.today()+dt.timedelta(days=5)
    with write_session(factory) as db:
        db.add(M.District(id='district',name='West Tripura',slug='west-tripura'))
        for i in range(20):
            job=M.Job(id='calendar-job-'+str(i),slug='calendar-'+str(i),title='Recruitment notice '+str(i),
                status='published',district_id='district',deadline=day)
            db.add(job);db.flush()
            db.add(M.RecruitmentEvent(job_id=job.id,kind='closing',event_date=day,previous_date=day-dt.timedelta(days=2)))
    queries=[]
    engine=factory.kw['bind']
    def capture(conn,cursor,statement,*args): queries.append(statement)
    event.listen(engine,'before_cursor_execute',capture)
    try:
        with factory() as db: result=recruitment_calendar(db=db,district='west-tripura')
    finally: event.remove(engine,'before_cursor_execute',capture)
    assert len(result['events'])==20
    assert all(e['previous_date']==str(day-dt.timedelta(days=2)) for e in result['events'])
    assert len(queries)<=4 and all(q.lstrip().upper().startswith('SELECT') for q in queries)
