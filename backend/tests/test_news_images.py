import io
import socket

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import models as M
from app.controllers import admin
from app.database import get_db
from app.ingestion import models as I
from app.ingestion.engine import IngestionService
from app.ingestion.fetcher import Fetcher
from app.ingestion.repository import write_session
from app.routes import public as public_routes
from app.utils.news_images import extract_article_image, store_news_image, validate_image_bytes


def public_dns(*args, **kwargs):
    return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]


def make_png(width=120, height=80):
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), (12, 34, 56)).save(buffer, "PNG")
    return buffer.getvalue()


PNG = make_png()


@pytest.fixture
def factory(tmp_path):
    engine = create_engine(
        "sqlite:///" + str(tmp_path / "images.db"),
        connect_args={"check_same_thread": False, "timeout": 30},
    )
    M.Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine, autoflush=False)
    yield sessions
    engine.dispose()


def news_source(sessions, domain="news.example"):
    with write_session(sessions) as db:
        source = M.Source(
            name="Test publisher", url=f"https://{domain}/list",
            kind="news", interval_minutes=120, enabled=True,
        )
        db.add(source)
        db.flush()
        source_id = source.id
        db.add(I.SourceConfig(source_id=source_id, domain=domain, settings={
            "domain": domain, "name": "Test publisher", "kind": "news",
            "adapter": "auto", "max_items": 40, "max_pages": 3,
            "start_urls": [source.url],
        }))
    return source_id


def public_client(sessions):
    app = FastAPI()
    app.include_router(public_routes.router)

    def override_db():
        db = sessions()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    return TestClient(app)


def test_metadata_extraction_and_validation():
    from bs4 import BeautifulSoup

    html = '''<html><head>
      <meta property="og:image" content="/media/photo.png">
      <meta property="og:image:alt" content="Palace gallery">
      <script type="application/ld+json">{"@type":"NewsArticle","image":{"url":"/ignored.png"}}</script>
    </head></html>'''
    meta = extract_article_image(BeautifulSoup(html, "html.parser"), "https://news.example/story")
    assert meta == {
        "image_url": "https://news.example/media/photo.png",
        "image_source": "og:image",
        "image_alt_text": "Palace gallery",
    }
    json_ld = extract_article_image(
        BeautifulSoup('<html><head><script type="application/ld+json">{"image":["https://cdn.example/a.png"]}</script></head></html>', "html.parser"),
        "https://news.example/story",
    )
    assert json_ld["image_url"] == "https://cdn.example/a.png" and json_ld["image_source"] == "json-ld"
    valid = validate_image_bytes(PNG)
    assert valid["content_type"] == "image/png" and valid["width"] == 120 and valid["height"] == 80
    assert valid["data"] == PNG and len(valid["sha256"]) == 64
    assert validate_image_bytes(b"not an image") is None


def test_ingestion_stores_validated_publisher_image_and_public_api_serves_it(factory):
    source_id = news_source(factory)
    article_url = "https://news.example/news/story"
    image_url = "https://cdn.news.example/photo.png"

    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if request.url.path == "/list":
            return httpx.Response(200, text='<article><a href="/news/story">Tripura palace gallery opens</a></article>')
        if str(request.url) == article_url:
            return httpx.Response(200, text=f'''<html><head>
              <meta property="article:published_time" content="2026-12-25T09:00:00+05:30" />
              <meta property="og:image" content="{image_url}" />
              <meta property="og:image:alt" content="Palace gallery" />
            </head><body><article><h1>Tripura palace gallery opens</h1>
            <p>Publisher prose must not be copied.</p></article></body></html>''')
        if str(request.url) == image_url:
            return httpx.Response(200, content=PNG, headers={"Content-Type": "image/png"})
        return httpx.Response(404)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    service = IngestionService(
        factory,
        fetcher_factory=lambda hosts: Fetcher(hosts, client=client, resolver=public_dns, min_interval=0),
    )
    service.enqueue_due(source_ids=[source_id])
    service.run_pending()
    with factory() as db:
        record = db.query(M.News).one()
        stored = db.get(M.NewsImage, record.id)
        assert record.image_url == image_url
        assert record.image_source == "og:image"
        assert record.image_alt_text == "Palace gallery"
        assert record.image_credit == "Test publisher"
        assert record.image_status == "stored"
        assert record.image_permission_status == "publisher_image_stored"
        assert stored.content_type == "image/png" and stored.data == PNG
        assert stored.source_url == image_url and stored.width == 120 and stored.height == 80
        assert "Publisher prose" not in str(db.query(I.Revision).one().after)
        slug = record.slug

    client.close()
    with public_client(factory) as api:
        listing = api.get("/api/news?limit=5").json()["items"][0]
        assert listing["has_stored_image"] is True
        assert listing["image_local_url"] == f"/api/news/{slug}/image"
        detail = api.get(f"/api/news-by-slug/{slug}").json()
        assert detail["has_stored_image"] is True
        image = api.get(f"/api/news/{slug}/image")
        assert image.status_code == 200
        assert image.headers["content-type"] == "image/png"
        assert image.content == PNG
        etag = image.headers["etag"]
        cached = api.get(f"/api/news/{slug}/image", headers={"If-None-Match": etag})
        assert cached.status_code == 304
        assert api.get("/api/news/missing/image").status_code == 404


def test_invalid_publisher_image_does_not_block_news_ingestion(factory):
    source_id = news_source(factory, "broken.example")
    article_url = "https://broken.example/news/story"
    image_url = "https://broken.example/photo.png"

    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if request.url.path == "/list":
            return httpx.Response(200, text='<article><a href="/news/story">Broken image news story</a></article>')
        if str(request.url) == article_url:
            return httpx.Response(200, text=f'''<html><head>
              <meta property="og:image" content="{image_url}" />
            </head><body><article><h1>Broken image news story</h1></article></body></html>''')
        return httpx.Response(200, content=b"not an image", headers={"Content-Type": "image/png"})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    service = IngestionService(
        factory,
        fetcher_factory=lambda hosts: Fetcher(hosts, client=client, resolver=public_dns, min_interval=0),
    )
    service.enqueue_due(source_ids=[source_id])
    results = service.run_pending()
    assert sum(result.get("created", 0) for result in results) == 1
    with factory() as db:
        record = db.query(M.News).one()
        assert record.image_url == image_url
        assert record.image_status == "failed"
        assert record.image_permission_status == "publisher_image_unavailable"
        assert db.query(M.NewsImage).count() == 0
        slug = record.slug
    client.close()
    with public_client(factory) as api:
        assert api.get("/api/news?limit=5").json()["items"][0]["has_stored_image"] is False
        assert api.get(f"/api/news/{slug}/image").status_code == 404


def test_startup_seed_preserves_stored_publisher_image_metadata(factory):
    from app.utils.seed import seed

    with write_session(factory) as db:
        source = M.Source(
            name="Test publisher", url="https://seed.example/", kind="news",
            interval_minutes=120, enabled=True,
        )
        db.add(source)
        db.flush()
        record = M.News(
            slug="seed-story", title="Seed story", status="published",
            source_url="https://seed.example/story", publisher="Test publisher",
            source_id=source.id, summary="Legacy scraped prose",
            image_url="https://seed.example/photo.png", image_source="og:image",
            image_alt_text="Seed photo", image_credit="Test publisher",
            image_status="stored", image_permission_status="publisher_image_stored",
        )
        db.add(record)
        db.flush()
        store_news_image(db, record, {
            **validate_image_bytes(PNG), "source_url": record.image_url,
        })
        news_id = record.id
    with write_session(factory) as db:
        seed(db)
        saved = db.get(M.News, news_id)
        assert saved.summary is None
        assert saved.image_url == "https://seed.example/photo.png"
        assert saved.image_status == "stored"
        assert saved.image_permission_status == "publisher_image_stored"
        assert saved.image_credit == "Test publisher"
        assert saved.image_alt_text == "Seed photo"
        assert db.get(M.NewsImage, news_id) is not None


def test_backfill_fetches_article_metadata_and_stores_image(factory, monkeypatch):
    with write_session(factory) as db:
        source = M.Source(
            name="Jagaran Tripura", url="https://jagarantripura.com/",
            kind="news", interval_minutes=120, enabled=True,
        )
        db.add(source)
        db.flush()
        source_id = source.id
        record = M.News(
            slug="backfill-story", title="Backfill story", status="published",
            source_url="https://jagarantripura.com/2026/12/25/backfill-story/",
            publisher="Jagaran Tripura", source_id=source_id,
            image_status="missing", image_permission_status="metadata_only_link",
        )
        db.add(record)
        db.flush()
        news_id = record.id
    article_url = "https://jagarantripura.com/2026/12/25/backfill-story/"
    image_url = "https://media.jagarantripura.com/photo.png"

    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if str(request.url) == article_url:
            return httpx.Response(200, text=f'''<html><head>
              <meta property="og:image" content="{image_url}" />
              <meta property="og:image:alt" content="Backfilled photo" />
            </head><body><article><h1>Backfill story</h1></article></body></html>''')
        if str(request.url) == image_url:
            return httpx.Response(200, content=PNG, headers={"Content-Type": "image/png"})
        return httpx.Response(404)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    monkeypatch.setattr(
        admin, "Fetcher",
        lambda hosts: Fetcher(hosts, client=client, resolver=public_dns, min_interval=0),
    )
    with factory() as db:
        stats = admin.backfill_images(db, limit=5)
        assert stats["stored"] == 1 and stats["failed"] == 0 and stats["remaining"] == 0
        record = db.get(M.News, news_id)
        stored = db.get(M.NewsImage, news_id)
        assert record.image_url == image_url
        assert record.image_alt_text == "Backfilled photo"
        assert record.image_status == "stored"
        assert record.image_permission_status == "publisher_image_stored"
        assert stored.data == PNG and stored.source_url == image_url
    client.close()
