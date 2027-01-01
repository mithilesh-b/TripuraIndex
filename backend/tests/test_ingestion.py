import datetime as dt
import json
import socket
import threading
from types import SimpleNamespace
import httpx
import pytest
from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app import models as M
from app.ingestion import models as I
from app.ingestion.api import make_router
from app.ingestion.engine import IngestionService, RetryTask
from app.ingestion.fetcher import Fetcher, PolicyBlocked, public_url
from app.ingestion.identity import canonical_url
from app.ingestion.parsers import extract_fields, discover
from app.ingestion.repository import write_session, utcnow, IdentityConflict, assert_owner
from app.ingestion.workflows import InngestIntegration


def public_dns(*args, **kwargs):
    return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]


@pytest.fixture
def setup(tmp_path):
    engine = create_engine("sqlite:///"+str(tmp_path/"ingestion.db"), connect_args={"check_same_thread": False, "timeout": 30})
    M.Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    clients = []
    def make(handler, domain="news.example", kind="news"):
        client = httpx.Client(transport=httpx.MockTransport(handler))
        clients.append(client)
        service = IngestionService(factory, fetcher_factory=lambda hosts: Fetcher(hosts, client=client, resolver=public_dns, min_interval=0))
        with write_session(factory) as db:
            source = M.Source(name="Test source", url="https://"+domain+"/list", kind=kind, interval_minutes=120, enabled=True)
            db.add(source); db.flush()
            source_id = source.id
            db.add(I.SourceConfig(source_id=source_id, domain=domain, settings={"domain": domain, "name": "Test publisher", "kind": kind, "adapter": "auto", "max_items": 40, "max_pages": 3, "start_urls": [source.url]}))
        return service, source_id
    yield factory, make
    for client in clients:
        client.close()
    engine.dispose()


def article(title="Tripura announces a public update"):
    return f'<html><head><meta property="article:published_time" content="2026-12-19T10:00:00+05:30" /></head><body><article><h1>{title}</h1><p>Publisher prose must not be copied into the database.</p></article></body></html>'


def news_handler(state):
    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if request.url.path == "/list":
            return httpx.Response(200, text='<article><h2><a href="/news/story?utm_source=feed">Tripura announces a public update</a></h2></article>')
        if state.get("fail"):
            return httpx.Response(503, headers={"Retry-After": "120"})
        etag = '"'+state.get("version", "1")+'"'
        if request.headers.get("if-none-match") == etag:
            return httpx.Response(304)
        return httpx.Response(200, text=article(state.get("title", "Tripura announces a public update")), headers={"ETag": etag})
    return handler


def force_document(service, source_id):
    with write_session(service.sessions) as db:
        resource = db.query(I.Resource).filter_by(source_id=source_id, role="item").first()
        return service._enqueue(db, db.get(M.Source, source_id), resource, force=True).id


def test_all_requested_sources_seed_once(setup):
    factory, _ = setup
    service = IngestionService(factory)
    first = service.seed_sources()
    assert len(first) == 14 and service.seed_sources() == first
    with factory() as db:
        assert db.query(I.SourceConfig).count() == 14
        assert db.query(M.Source).count() == 14
    assert len(service.enqueue_due()) >= 14
    with factory() as db:
        count = db.query(I.Task).count()
    service.enqueue_due()
    with factory() as db:
        assert db.query(I.Task).count() == count


def test_canonical_urls_preserve_meaningful_ids():
    assert canonical_url("https://NEWS.example/story?id=2&utm_source=a#top") == "https://news.example/story?id=2"
    assert canonical_url("https://news.example/story?id=1") != canonical_url("https://news.example/story?id=2")
    with pytest.raises(ValueError):
        canonical_url("https://user:password@news.example/story")


def test_tourism_queue_updates_official_destination_without_duplicate(setup):
    factory, make = setup
    directory = "https://ttdcl.tripura.cloud/destination.php"
    details = "https://ttdcl.tripura.cloud/single-tour.php?id=8"
    state = {"title": "Neermahal Water Palace"}

    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if str(request.url) == directory:
            return httpx.Response(200, text="""
                <h3><a href="single-tour.php?id=8">Neermahal....</a></h3>
                <h3><a href="single-tour.php?id=8&amp;utm_source=test">Neermahal....</a></h3>
                <h3><a href="https://other.gov.in/single-tour.php?id=8">Unrelated</a></h3>
            """)
        assert str(request.url) == details
        return httpx.Response(200, text=f'<h3 class="accessibility-plugin-ac myColTxt">{state["title"]}</h3>')

    service, source_id = make(handler, domain="ttdcl.tripura.cloud", kind="tourism")
    with write_session(factory) as db:
        config = db.get(I.SourceConfig, source_id)
        config.settings = {**config.settings, "official": True, "start_urls": [directory]}
    [task] = service.enqueue_due(source_ids=[source_id])
    assert service.execute(task)["found"] == 1
    assert service.run_pending(workers=1)[0]["created"] == 1
    assert service.execute(force_document(service, source_id))["unchanged"] == 1
    state["title"] = "Neermahal"
    assert service.execute(force_document(service, source_id))["updated"] == 1
    with factory() as db:
        spot = db.query(M.TouristSpot).one()
        assert (spot.title, spot.status, spot.source_url) == ("Neermahal", "published", details)
        assert db.query(I.Revision).count() == 2


def test_private_dns_and_redirects_are_rejected():
    def private_dns(*args, **kwargs):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 443))]
    with pytest.raises(PolicyBlocked):
        public_url("https://news.example/", ["news.example"], private_dns)
    seen = []
    def respond(request):
        seen.append(str(request.url))
        return httpx.Response(404) if request.url.path == "/robots.txt" else httpx.Response(302, headers={"Location": "http://127.0.0.1/private"})
    with httpx.Client(transport=httpx.MockTransport(respond)) as client:
        fetcher = Fetcher(["news.example"], client=client, resolver=public_dns, min_interval=0)
        with pytest.raises(PolicyBlocked):
            fetcher.get("https://news.example/story")
    assert not any("127.0.0.1" in value for value in seen)


def test_robots_block_is_visible_and_does_not_fetch_content(setup):
    factory, make = setup
    seen = []
    def handler(request):
        seen.append(request.url.path)
        return httpx.Response(200, text="User-agent: *\nDisallow: /list")
    service, source = make(handler)
    service.enqueue_due()
    result = service.run_pending()
    assert result[0]["state"] == "blocked" and seen == ["/robots.txt"]
    with factory() as db:
        assert db.query(M.News).count() == 0
        assert db.query(I.Task).one().state == "blocked"


def test_news_duplicate_retries_changes_and_reverts(setup):
    factory, make = setup
    state = {}
    service, source = make(news_handler(state))
    service.enqueue_due(); service.run_pending()
    assert service.execute(force_document(service, source))["unchanged"] == 1
    state.update(version="2", title="Tripura publishes an updated public notice")
    service.execute(force_document(service, source))
    state.update(version="3", title="Tripura announces a public update")
    service.execute(force_document(service, source))
    with factory() as db:
        assert db.query(M.News).count() == 1
        assert db.query(I.Item).one().revision == 3
        assert [r.version for r in db.query(I.Revision).order_by(I.Revision.version)] == [1, 2, 3]
        stored = json.dumps([row.after for row in db.query(I.Revision).all()])
        assert "Publisher prose" not in stored
        assert db.query(M.News).one().summary is None


def test_errors_do_not_advance_accepted_etag_or_fingerprint(setup):
    factory, make = setup
    state = {}
    service, source = make(news_handler(state))
    service.enqueue_due(); service.run_pending()
    with factory() as db:
        resource = db.query(I.Resource).filter_by(role="item").one()
        accepted = resource.etag, resource.body_hash
    state.update(fail=True, version="2")
    result = service.execute(force_document(service, source), raise_retry=False)
    assert result["state"] == "retry"
    with factory() as db:
        resource = db.query(I.Resource).filter_by(role="item").one()
        assert (resource.etag, resource.body_hash) == accepted
        assert db.query(I.Item).one().revision == 1


def make_pdf(deadline="25 December 2026"):
    import pymupdf
    document = pymupdf.open()
    page = document.new_page()
    page.insert_text((40, 50), "Tripura Public Service Commission\nAdvertisement No.: TPSC/01/2026\nPost Name: Assistant\nQualification: Graduate\nTotal Vacancies: 12\nLast date: "+deadline)
    data = document.tobytes(); document.close()
    return data


def test_pdf_deadline_cdc_updates_existing_job_and_calendar(setup):
    factory, make = setup
    state = {"pdf": make_pdf()}
    def handler(request):
        if request.url.path == "/robots.txt": return httpx.Response(404)
        if request.url.path == "/list": return httpx.Response(200, text='<a href="/assistant.pdf">TPSC Assistant Recruitment 2026</a>')
        return httpx.Response(200, content=state["pdf"], headers={"Content-Type": "application/pdf"})
    service, source = make(handler, "tpsc.tripura.gov.in", "jobs")
    service.enqueue_due(); service.run_pending()
    state["pdf"] = make_pdf("31 December 2026")
    service.execute(force_document(service, source))
    service.execute(force_document(service, source))
    with factory() as db:
        job = db.query(M.Job).one()
        assert job.deadline == dt.date(2026, 12, 31) and job.status == "published"
        assert job.vacancies == 12 and job.qualification == "Graduate"
        assert db.query(I.Item).one().revision == 2
        assert db.query(M.JobUpdate).filter_by(field="deadline").count() == 1
        closing = db.query(M.RecruitmentEvent).filter_by(kind="closing").one()
        assert closing.event_date == job.deadline and closing.previous_date == dt.date(2026, 12, 25)
        assert db.query(M.OfficialDocument).count() == 1


def test_cross_source_pdf_duplicates_are_one_record(setup):
    factory, make = setup
    pdf = make_pdf()
    def handler(request):
        if request.url.path == "/robots.txt": return httpx.Response(404)
        if request.url.path == "/list": return httpx.Response(200, text='<a href="https://tpsc.tripura.gov.in/assistant.pdf">TPSC Assistant Recruitment 2026</a>')
        return httpx.Response(200, content=pdf)
    service, first = make(handler, "first.example", "jobs")
    _, second = make(handler, "second.example", "jobs")
    service.enqueue_due(); service.run_pending(workers=4)
    with factory() as db:
        assert db.query(M.Job).count() == 1
        assert db.query(I.Item).count() == 1
        assert db.query(I.Attribution).count() == 2


def test_known_documents_are_revisited_when_listing_is_unchanged(setup):
    factory, make = setup
    state = {}
    service, source = make(news_handler(state))
    service.enqueue_due(); service.run_pending()
    state.update(version="2", title="Tripura reports a changed document")
    service.enqueue_due(source_ids=[source], force=True)
    service.run_pending()
    with factory() as db:
        assert db.query(M.News).one().title == state["title"]
        assert db.query(I.Item).one().revision == 2


def test_parse_failure_is_held_for_review(setup):
    factory, make = setup
    service, source = make(lambda request: httpx.Response(404) if request.url.path == "/robots.txt" else httpx.Response(200, text='<div id="root">Enable JavaScript</div>'))
    service.enqueue_due(); results = service.run_pending()
    assert results[0]["state"] == "blocked" and "JavaScript" in results[0]["error"]
    with factory() as db:
        assert db.query(I.Item).count() == 0
        assert db.query(I.Resource).one().etag is None


def test_expired_worker_is_fenced_out(setup):
    factory, make = setup
    service, source = make(news_handler({}))
    task_id = service.enqueue_due()[0]
    claim = service._claim(task_id)
    with write_session(factory) as db:
        db.get(I.Task, task_id).lease_until = utcnow()-dt.timedelta(seconds=1)
        db.get(I.Lease, claim["lease_name"]).expires_at = utcnow()-dt.timedelta(seconds=1)
    replacement = service._claim(task_id)
    assert replacement["owner"] != claim["owner"]
    with pytest.raises(IdentityConflict), write_session(factory) as db:
        assert_owner(db, task_id, claim["owner"])


def test_outbox_reuses_event_ids_after_delivery_failure(setup):
    factory, make = setup
    service, _ = make(news_handler({}))
    service.enqueue_due()
    integration = InngestIntegration(service)
    sent = []
    class Client:
        fail = True
        def send_sync(self, events):
            sent.append([event.id for event in events])
            if self.fail: raise RuntimeError("Delivery interrupted")
    integration.client = client = Client()
    with pytest.raises(RuntimeError): integration.publish_pending()
    with factory() as db: assert db.query(I.Task).one().delivered_at is None
    client.fail = False
    assert integration.publish_pending()["published"] == 1
    assert sent[0] == sent[1]


def test_admin_api_is_authenticated_and_queues_without_keys(setup, monkeypatch):
    factory, make = setup
    service, source = make(news_handler({}))
    monkeypatch.setenv("INGESTION_LOCAL_WORKER", "false")
    monkeypatch.setenv("ENABLE_SCHEDULER", "false")
    monkeypatch.setenv("INNGEST_EVENT_KEY", "never-return-this-secret")
    def admin(authorization: str = Header(default="")):
        if authorization != "Bearer test-admin": raise HTTPException(401)
    app = FastAPI(); app.include_router(make_router(service, InngestIntegration(service), admin))
    with TestClient(app) as client:
        assert client.get("/api/admin/ingestion/status").status_code == 401
        headers = {"Authorization": "Bearer test-admin"}
        result = client.post("/api/admin/ingestion/enqueue", json={"source_ids": [source]}, headers=headers)
        assert result.status_code == 202 and result.json()["mode"] == "waiting_for_configuration"
        status = client.get("/api/admin/ingestion/status", headers=headers)
        assert "never-return-this-secret" not in status.text
        assert status.json()["tasks"]["pending"] == 1
        sources = client.get('/api/admin/ingestion/sources', headers=headers)
        assert sources.status_code == 200 and sources.json()[0]['task_states']['pending'] == 1


def test_inngest_configuration_and_fastapi_registration(setup, monkeypatch):
    factory, _ = setup
    monkeypatch.setenv("ENABLE_INNGEST", "true")
    monkeypatch.setenv("INNGEST_DEV", "true")
    monkeypatch.setenv("ENVIRONMENT", "development")
    service = IngestionService(factory)
    integration = InngestIntegration(service)
    app = FastAPI(); integration.configure(app, lambda: {})
    assert len(integration.functions) == 3
    with TestClient(app) as client:
        assert client.get("/api/inngest").status_code == 200
    monkeypatch.setenv("ENVIRONMENT", "production")
    with pytest.raises(RuntimeError): InngestIntegration(service).configure(FastAPI(), lambda: {})


def test_date_evidence_and_conflicts_are_explicit():
    fields, evidence = extract_fields("Last date: 25 December 2026\nThe deadline is extended up to 31 December 2026")
    assert fields["deadline"] == "2026-12-31" and evidence["fields"]["deadline"]
    fields, evidence = extract_fields("Last date: 25 December 2026\nClosing date: 31 December 2026")
    assert "deadline" not in fields and len(evidence["conflicts"]["deadline"]) == 2
    assert extract_fields("Last date: ২৫/১২/২০২৬")[0]["deadline"] == "2026-12-25"
    assert extract_fields('Post Name:\nExtension Officer\nQualification: Graduate')[0]['post_name'] == 'Extension Officer'


def test_json_and_feed_discovery():
    rows = discover(b'{"items":[{"title":"Recruitment notice", "url":"/notice.pdf"}]}', "https://news.example/api", "jobs")
    assert rows[0]["url"] == "https://news.example/notice.pdf"
    rows = discover(b'<rss version="2.0"><channel><title>News</title><item><title>Tripura news update</title><link>https://news.example/story</link></item></channel></rss>', "https://news.example/feed", "news")
    assert rows[0]["title"] == "Tripura news update"


def test_source_navigation_and_windows_style_notice_links():
    from app.ingestion.parsers import article_url_allowed
    assert not article_url_allowed('https://tripurainfo.com/Tripurainfo-Our-Services-Contents.htm')
    assert not article_url_allowed('https://tripuratimes.com/News/Entertainment-News-7.html')
    assert article_url_allowed('https://tripurainfo.com/EnglishNews.aspx?intnid=123')
    rows = discover(b'<a href="assets\\Docs\\notice.pdf">Recruitment notification for extension officers</a><a href="/advertisement">Advertisement</a>', 'https://recruitment.industriestripura.in/', 'jobs')
    assert rows[0]['url'] == 'https://recruitment.industriestripura.in/assets/Docs/notice.pdf'
    assert rows[1]['role'] == 'listing'


def test_transport_aliases_and_publisher_ids():
    from app.ingestion.identity import identities
    def aliases(url): return set(identities({'kind': 'news', 'source_url': url}))
    assert aliases('http://www.news.example/story') & aliases('https://news.example/story')
    assert aliases('https://tripurainfo.com/EnglishNews.aspx?intnid=10&title=Old') & aliases('https://tripurainfo.com/EnglishNews.aspx?intnid=10&title=New')
    assert not (aliases('https://tripurainfo.com/EnglishNews.aspx?intnid=10') & aliases('https://tripurainfo.com/EnglishNews.aspx?intnid=11'))


def test_index_page_never_becomes_a_job(setup):
    factory, make = setup
    def handler(request):
        if request.url.path == '/robots.txt': return httpx.Response(404)
        if request.url.path == '/list':
            return httpx.Response(200, text='<a href="/advertisement">Advertisement</a>')
        return httpx.Response(200, text='<h1>Advertisement</h1><a href="/archive">Recruitment archive</a>')
    service, source = make(handler, kind='jobs')
    service.enqueue_due(); service.run_pending(2, 1)
    with factory() as db:
        assert db.query(M.Job).count() == 0
        assert db.query(I.Resource).filter_by(url='https://news.example/advertisement').one().role == 'listing'


def test_paginated_index_refreshes_when_root_is_unchanged(setup, monkeypatch):
    factory, make = setup
    state = {'version': 1}
    def handler(request):
        if request.url.path == '/robots.txt': return httpx.Response(404)
        if request.url.path == '/list':
            if request.headers.get('if-none-match') == 'root-stable': return httpx.Response(304)
            return httpx.Response(200, headers={'ETag': 'root-stable'}, text='<a rel="next" href="/page2">Older posts</a>')
        if request.url.path == '/page2':
            return httpx.Response(200, text=f'<article><a href="/story{state["version"]}">Tripura publishes another public update</a></article>')
        return httpx.Response(200, text=article('Tripura public update '+request.url.path))
    service, source = make(handler)
    service.enqueue_due(); service.run_pending()
    state['version'] = 2
    monkeypatch.setattr('app.ingestion.engine.utcnow', lambda: utcnow()+dt.timedelta(hours=3))
    service.enqueue_due(); service.run_pending()
    with factory() as db:
        assert db.query(M.News).count() == 2
        assert db.query(I.Resource).filter_by(url='https://news.example/list').one().http_status == 304


def test_superseded_worker_does_not_fail_the_queue_or_replace_new_owner(setup, monkeypatch):
    factory, make = setup
    service, source = make(news_handler({}))
    task_id = service.enqueue_due()[0]
    process = service._process
    replacement = {}
    def lose_lease(claim):
        with write_session(factory) as db:
            db.get(I.Task, task_id).lease_until = utcnow()-dt.timedelta(seconds=1)
            db.get(I.Lease, claim['lease_name']).expires_at = utcnow()-dt.timedelta(seconds=1)
        replacement.update(service._claim(task_id))
        return process(claim)
    monkeypatch.setattr(service, '_process', lose_lease)
    assert service.execute(task_id) == {'id': task_id, 'state': 'superseded'}
    with factory() as db:
        task = db.get(I.Task, task_id)
        assert task.state == 'running' and task.lease_owner == replacement['owner']
        assert db.query(I.Item).count() == 0 and db.query(M.SourceRun).count() == 0
    assert service._finish({'id': task_id, 'owner': 'obsolete'})['state'] == 'superseded'


def test_browser_verification_is_a_visible_block_not_a_job(setup):
    factory, make = setup
    def handler(request):
        if request.url.path == '/robots.txt': return httpx.Response(404)
        return httpx.Response(200, text='<html><title>Checking your browser before accessing</title><body>Please wait</body></html>')
    service, source = make(handler, kind='jobs')
    service.enqueue_due()
    result = service.run_pending()[0]
    assert result['state'] == 'blocked' and 'publisher-approved' in result['error']
    with factory() as db: assert db.query(I.Item).count() == 0


def test_busy_domain_backlog_cannot_hide_other_publishers(setup):
    from sqlalchemy import event
    factory, make = setup
    service, busy = make(news_handler({}), domain='busy.example')
    _, other = make(news_handler({}), domain='other.example')
    with write_session(factory) as db:
        for number in range(205):
            db.add(I.Resource(id=f'busy-{number}', source_id=busy, url=f'https://busy.example/{number}'))
        db.add(I.Resource(id='other-resource', source_id=other, url='https://other.example/news/fresh'))
        db.flush()
        for number in range(205):
            db.add(I.Task(id=f'task-{number}', dedup_key=f'key-{number}', resource_id=f'busy-{number}', source_id=busy,
                          kind='document', available_at=utcnow()-dt.timedelta(minutes=5)))
        db.add(I.Task(id='other-task', dedup_key='other-key', resource_id='other-resource', source_id=other, kind='document'))
        db.add(I.Lease(name='domain:busy.example', owner='active-worker', expires_at=utcnow()+dt.timedelta(minutes=5)))
    reads = []
    engine = factory.kw['bind']
    def count(_, __, sql, *args):
        if sql.lstrip().upper().startswith('SELECT'): reads.append(sql)
    event.listen(engine, 'before_cursor_execute', count)
    try: claim = service._claim()
    finally: event.remove(engine, 'before_cursor_execute', count)
    assert claim['id'] == 'other-task'
    assert len(reads) <= 8, 'claim reads must not grow with the busy backlog'


def test_discovery_is_not_starved_by_historical_document_rechecks(setup):
    factory, make = setup
    service, source = make(news_handler({}))
    with write_session(factory) as db:
        record = db.get(M.Source, source)
        old = service.resource(db, source, 'https://news.example/old.pdf')
        listing = service.resource(db, source, 'https://news.example/list', role='listing')
        service._enqueue(db, record, old, now=utcnow()-dt.timedelta(hours=1))
        fresh = service._enqueue(db, record, listing)
        fresh_id = fresh.id
    assert service._claim()['id'] == fresh_id


def test_bulk_enqueue_has_constant_reads_and_remains_idempotent(setup):
    from sqlalchemy import event
    factory, make = setup
    service, source = make(news_handler({}))
    reads = []
    engine = factory.kw['bind']
    def count(_, __, sql, *args):
        if sql.lstrip().upper().startswith('SELECT'): reads.append(sql)
    with write_session(factory) as db:
        record = db.get(M.Source, source)
        resources = [I.Resource(id=f'resource-{i}', source_id=source, url=f'https://news.example/news/{i}') for i in range(205)]
        db.add_all(resources); db.flush()
        event.listen(engine, 'before_cursor_execute', count)
        try:
            first = service._enqueue_many(db, record, resources)
            second = service._enqueue_many(db, record, resources)
        finally: event.remove(engine, 'before_cursor_execute', count)
        assert [x.id for x in first] == [x.id for x in second]
        assert len(first) == 205 and len(reads) <= 3
        assert db.query(I.Task).count() == 205


def test_unseen_document_runs_before_rechecking_a_historical_pdf(setup):
    factory, make = setup
    service, source = make(news_handler({}))
    with write_session(factory) as db:
        record = db.get(M.Source, source)
        old = service.resource(db, source, 'https://news.example/historical.pdf')
        old.body_hash = 'previously-fetched'
        fresh = service.resource(db, source, 'https://news.example/news/new')
        service._enqueue(db, record, old, now=utcnow()-dt.timedelta(hours=2))
        fresh_id = service._enqueue(db, record, fresh).id
    assert service._claim()['id'] == fresh_id


def test_finished_source_rotates_behind_other_waiting_publishers(setup):
    factory, make = setup
    service, first = make(news_handler({}), domain='first.example')
    _, second = make(news_handler({}), domain='second.example')
    with write_session(factory) as db:
        for number in range(2):
            resource = service.resource(db, first, f'https://first.example/news/{number}')
            service._enqueue(db, db.get(M.Source, first), resource, now=utcnow()-dt.timedelta(hours=1))
        resource = service.resource(db, second, 'https://second.example/news/1')
        second_id = service._enqueue(db, db.get(M.Source, second), resource).id
    claim = service._claim()
    assert claim['source']['id'] == first
    service._finish(claim)
    assert service._claim()['id'] == second_id


def test_tripura_recruitment_rows_ignore_navigation_and_generic_download_labels():
    page = b"""<a href="/notifications">Notifications</a><table>
      <tr><td class="views-field-title">Result of Tripura Board interviews</td>
      <td><a href="/files/results.pdf">View/Download</a></td></tr>
      <tr><td class="views-field-title">Recruitment of PWD engineers</td>
      <td><a href="/files/pwd.pdf">View/Download</a></td></tr></table>"""
    rows = discover(page, "https://tripura.gov.in/recruitments", "jobs")
    assert [row["title"] for row in rows] == ["Result of Tripura Board interviews", "Recruitment of PWD engineers"]


def test_drdo_vacancies_use_detail_dates_without_creating_jobs_for_attachments():
    from app.ingestion.parsers import extract
    from app.job_categories import job_categories
    url = "https://www.drdo.gov.in/drdo/en/offerings/vacancies"
    page = b"""<div class="vacinfogroup"><div class="vacanciess-desc">Scientist walk-in interview</div>
    <div class="vacanciess-view-node"><a href="http://www.drdo.gov.in/drdo/en/offerings/vacancies/scientist">View More</a></div></div>
    <a rel="next" href="?page=1">Next</a>"""
    rows = discover(page, url, "jobs")
    assert [row["url"] for row in rows] == [url + "/scientist", url + "?page=1"]
    assert rows[1]["role"] == "listing"
    detail = b"""<html><title>Scientist walk-in interview | DRDO</title><body><h1>Organisation name</h1>
    <main>Start Date 17-12-2026 End Date 27-12-2026
    <a href="/drdo/sites/default/files/vacancy/scientist.pdf">View</a></main></body></html>"""
    payload, links, _ = extract(SimpleNamespace(url=rows[0]["url"], body=detail), {"kind":"jobs"})
    assert not links and payload["notification_url"].endswith("scientist.pdf")
    assert payload["title"] == "Scientist walk-in interview"
    assert payload["job_type"] == "government"
    assert payload["application_start"] == "2026-12-17" and payload["deadline"] == "2026-12-27"
    assert "central-government" in job_categories(SimpleNamespace(**payload))


def test_tripura_recruitment_source_does_not_reuse_news_source(setup):
    factory, _ = setup
    with write_session(factory) as db:
        db.add(M.Source(name="Tripura Government Portal", url="https://tripura.gov.in/", kind="news"))
    IngestionService(factory).seed_sources()
    with factory() as db:
        config = db.query(I.SourceConfig).filter_by(domain="tripura.gov.in").one()
        assert db.get(M.Source, config.source_id).kind == "jobs"
        assert config.settings["start_urls"] == ["https://tripura.gov.in/recruitments"]
