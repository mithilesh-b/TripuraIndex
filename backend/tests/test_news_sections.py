import socket

import httpx
import pytest
from bs4 import BeautifulSoup
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import models as M
from app.database import get_db
from app.ingestion import models as I
from app.ingestion.engine import IngestionService
from app.ingestion.fetcher import Fetcher
from app.ingestion.repository import write_session
from app.routes import public as public_routes
from app.utils.news_sections import (
    NEWS_SECTIONS, classify_section_labels, extract_news_section, section_from_url,
)


def public_dns(*args, **kwargs):
    return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]


@pytest.fixture
def factory(tmp_path):
    engine = create_engine(
        "sqlite:///" + str(tmp_path / "sections.db"),
        connect_args={"check_same_thread": False, "timeout": 30},
    )
    M.Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine, autoflush=False)
    yield sessions
    engine.dispose()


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


def make_news_source(sessions, domain="sections.example", start_path="/local-news/"):
    with write_session(sessions) as db:
        source = M.Source(
            name="Test publisher", url=f"https://{domain}{start_path}",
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


def test_publisher_url_patterns_map_to_canonical_sections():
    assert NEWS_SECTIONS == (
        "local", "north-east", "national", "top", "world", "sports",
        "entertainment", "business", "health", "tech",
    )
    assert section_from_url("https://tripurachronicle.in/local-news/story/") == ["local"]
    assert section_from_url("https://tripurachronicle.in/national-news/story/") == ["national"]
    assert section_from_url("https://tripurachronicle.in/category/top-news/") == ["top"]
    assert section_from_url("https://tripurainfo.com/NationalNewDetails.aspx?intnid=1") == ["national"]
    assert section_from_url("https://tripurainfo.com/BanglaKhabar.aspx?intnid=1") == ["local"]
    assert section_from_url("https://tripurainfoway.com/news-details/WN/123/story.html") == ["world"]
    assert section_from_url("https://tripurainfoway.com/news-details/IN/123/story.html") == ["national"]
    assert section_from_url("https://jagarantripura.com/2026/12/27/story/") == []
    assert section_from_url("https://tripuratimes.com/ttimes/story-45000.html") == []
    assert section_from_url("https://nenow.in/north-east-news/tripura/story.html") == ["north-east"]


def test_article_metadata_extracts_section_and_top_flag():
    html = '''<html><head>
      <meta property="article:section" content="Local News" />
      <script type="application/ld+json">{"@type":"NewsArticle","articleSection":"Local News, Top News"}</script>
    </head><body><article><h1>Story</h1></article></body></html>'''
    section, is_top, publisher = extract_news_section(
        BeautifulSoup(html, "html.parser"),
        "https://tripurachronicle.in/local-news/story/",
    )
    assert section == "local"
    assert is_top is True
    assert "Local News" in publisher and "Top News" in publisher

    top_only = classify_section_labels(["Top News"])
    assert top_only == ("top", True, "Top News")

    unknown = classify_section_labels(["Announcements"])
    assert unknown == (None, False, None)
    assert extract_news_section(None, "https://example.com/other/story/") == (None, False, None)


def test_jagaran_category_pill_is_not_confused_by_site_navigation():
    html = '''<html><body>
      <nav><a href="https://jagarantripura.com/category/tripura/">ত্রিপুরা</a>
           <a href="https://jagarantripura.com/category/nation/">দেশ</a></nav>
      <article>
        <a class="catpill" href="https://jagarantripura.com/category/north-east/">উত্তর-পূর্বাঞ্চল</a>
        <h1>Story</h1>
      </article>
    </body></html>'''
    section, is_top, publisher = extract_news_section(
        BeautifulSoup(html, "html.parser"),
        "https://jagarantripura.com/2026/12/27/assam-story/",
    )
    assert section == "north-east"
    assert is_top is False
    assert publisher == "উত্তর-পূর্বাঞ্চল"

    html_top = html.replace('category/north-east/">উত্তর-পূর্বাঞ্চল', 'category/mainslideshow/">মুখ্য খবর')
    assert extract_news_section(
        BeautifulSoup(html_top, "html.parser"),
        "https://jagarantripura.com/2026/12/27/assam-story/",
    )[0:2] == ("top", True)


def test_ingestion_persists_publisher_section_and_public_api_filters(factory):
    source_id = make_news_source(factory)
    list_url = "https://sections.example/local-news/"
    article_url = "https://sections.example/local-news/tripura-story"

    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if str(request.url) == list_url:
            return httpx.Response(
                200,
                text='<article><a href="/local-news/tripura-story">Tripura local story update</a></article>',
            )
        if str(request.url) == article_url:
            return httpx.Response(200, text='''<html><head>
              <meta property="article:published_time" content="2026-12-25T09:00:00+05:30" />
              <meta property="article:section" content="Local News" />
              <script type="application/ld+json">{"@type":"NewsArticle","articleSection":"Local News, Top News"}</script>
            </head><body><article><h1>Tripura local story update</h1></article></body></html>''')
        return httpx.Response(404)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    service = IngestionService(
        factory,
        fetcher_factory=lambda hosts: Fetcher(hosts, client=client, resolver=public_dns, min_interval=0),
    )
    service.enqueue_due(source_ids=[source_id])
    service.run_pending()
    client.close()

    with factory() as db:
        record = db.query(M.News).one()
        assert record.section == "local"
        assert record.is_top is True
        assert record.publisher_section == "Local News, Top News"
        db.add(M.News(
            slug="national-only", title="National only story", status="published",
            source_url="https://sections.example/national-news/national-only",
            section="national", is_top=False, publisher="Test publisher",
        ))
        db.add(M.News(
            slug="top-only", title="Top only story", status="published",
            source_url="https://sections.example/top-only",
            section="top", is_top=True, publisher="Test publisher",
        ))
        db.commit()

    with public_client(factory) as api:
        local = api.get("/api/news?section=local").json()
        assert local["total"] == 1 and local["items"][0]["section"] == "local"
        top = api.get("/api/news?section=top").json()
        assert top["total"] == 2
        assert {item["slug"] for item in top["items"]} == {local["items"][0]["slug"], "top-only"}
        national = api.get("/api/news?section=national").json()
        assert national["total"] == 1 and national["items"][0]["slug"] == "national-only"
        assert api.get("/api/news?section=local&limit=1").json()["items"][0]["is_top"] is True
        assert api.get("/api/news?section=unknown").status_code == 400
