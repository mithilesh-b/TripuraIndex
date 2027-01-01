"""Public analytics collection, privacy guards and admin reporting."""
import datetime as dt
import os
import sys
from types import SimpleNamespace

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_tripura.db")
os.environ.setdefault("ENABLE_SCHEDULER", "false")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi.testclient import TestClient  # noqa: E402

from app import models as M  # noqa: E402
from app.auth import token  # noqa: E402
from app.controllers import analytics as analytics_controller  # noqa: E402
from app.main import SessionLocal, app  # noqa: E402

ADMIN_EMAIL = "analytics-admin@test.in"
USER_EMAIL = "analytics-user@test.in"


def _cleanup():
    db = SessionLocal()
    try:
        db.query(M.AnalyticsEvent).delete(synchronize_session=False)
        db.query(M.User).filter(M.User.email.in_([ADMIN_EMAIL, USER_EMAIL])).delete(synchronize_session=False)
        db.commit()
    finally:
        db.close()


def _user(email, role):
    db = SessionLocal()
    try:
        user = db.query(M.User).filter_by(email=email).first()
        if not user:
            user = M.User(email=email, name="Analytics Test", role=role, auth_provider="google", email_verified=True)
            db.add(user)
            db.commit()
            db.refresh(user)
        return user.id
    finally:
        db.close()


def _headers(user_id, email, role):
    return {"Authorization": "Bearer " + token(SimpleNamespace(id=user_id, email=email, role=role))}


def test_analytics_collect_overview_privacy_and_auth():
    with TestClient(app) as client:
        _cleanup()
        db = SessionLocal()
        try:
            db.query(M.AnalyticsEvent).delete(synchronize_session=False)
            db.commit()
        finally:
            db.close()

        # Admin reporting is protected by the admin role.
        assert client.get("/api/admin/analytics/overview").status_code == 401
        user_id = _user(USER_EMAIL, "user")
        admin_id = _user(ADMIN_EMAIL, "admin")
        user_headers = _headers(user_id, USER_EMAIL, "user")
        admin_headers = _headers(admin_id, ADMIN_EMAIL, "admin")
        assert client.get("/api/admin/analytics/overview", headers=user_headers).status_code == 403

        try:
            desktop_ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36"
            mobile_ua = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36"

            first = client.post(
                "/api/analytics/collect",
                headers={"User-Agent": desktop_ua, "Accept-Language": "en-IN,en;q=0.9"},
                json={
                    "path": "/pytest-analytics-news",
                    "title": "Analytics fixture news",
                    "visitor_id": "visitor-alpha-0001",
                    "session_id": "session-alpha-0001",
                    "referrer": "https://www.google.com/search?q=tripura+news",
                    "host": "tripuraindex.in",
                    "utm_source": "Newsletter",
                    "utm_medium": "Email",
                    "utm_campaign": "Weekly",
                },
            )
            assert first.status_code == 200, first.text
            assert first.json() == {"ok": True, "tracked": True}

            second = client.post(
                "/api/analytics/collect",
                headers={"User-Agent": desktop_ua},
                json={
                    "path": "/pytest-analytics-jobs?ignored=1#fragment",
                    "title": "Analytics fixture jobs",
                    "visitor_id": "visitor-alpha-0001",
                    "session_id": "session-alpha-0001",
                    "host": "tripuraindex.in",
                },
            )
            assert second.status_code == 200 and second.json()["tracked"] is True

            third = client.post(
                "/api/analytics/collect",
                headers={
                    "User-Agent": mobile_ua,
                    "CF-IPCountry": "in",
                    "CF-Region": "Tripura",
                    "CF-IPCity": "Agartala",
                },
                json={
                    "path": "/pytest-analytics-news",
                    "title": "Analytics fixture news",
                    "visitor_id": "visitor-beta-0001",
                    "session_id": "session-beta-0001",
                    "referrer": "https://m.facebook.com/story.php?id=1",
                    "host": "tripuraindex.in",
                },
            )
            assert third.status_code == 200 and third.json()["tracked"] is True

            # Bots and privacy signals are acknowledged without creating rows.
            bot = client.post(
                "/api/analytics/collect",
                headers={"User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"},
                json={"path": "/pytest-analytics-bot", "visitor_id": "visitor-bot-0001", "session_id": "session-bot-0001"},
            )
            assert bot.status_code == 200 and bot.json() == {"ok": True, "tracked": False, "reason": "bot"}
            dnt = client.post(
                "/api/analytics/collect",
                headers={"DNT": "1"},
                json={"path": "/pytest-analytics-dnt", "visitor_id": "visitor-dnt-0001", "session_id": "session-dnt-0001"},
            )
            assert dnt.status_code == 200 and dnt.json()["tracked"] is False
            gpc = client.post(
                "/api/analytics/collect",
                headers={"Sec-GPC": "1"},
                json={"path": "/pytest-analytics-gpc", "visitor_id": "visitor-gpc-0001", "session_id": "session-gpc-0001"},
            )
            assert gpc.status_code == 200 and gpc.json()["tracked"] is False

            # Invalid/private paths are rejected by server validation.
            for bad in ("https://example.com/x", "//evil.example/x", "/api/admin/news", "/admin", "/_next/static/app.js", "/image.png"):
                response = client.post("/api/analytics/collect", json={"path": bad})
                assert response.status_code == 400, (bad, response.status_code)
            too_long = client.post("/api/analytics/collect", json={"path": "/ok", "title": "x" * 301})
            assert too_long.status_code == 422

            data = client.get("/api/admin/analytics/overview?days=7", headers=admin_headers)
            assert data.status_code == 200, data.text
            body = data.json()

            assert body["range"]["days"] == 7 and len(body["daily"]) == 7
            assert body["totals"]["pageviews"] == 3
            assert body["totals"]["visitors"] == 2
            assert body["totals"]["sessions"] == 2
            assert body["totals"]["pages_per_session"] == 1.5
            assert body["totals"]["bounce_sessions"] == 1
            assert body["totals"]["bounce_rate"] == 50.0
            assert body["totals"]["today_pageviews"] == 3
            assert body["totals"]["today_visitors"] == 2
            assert body["totals"]["live_visitors"] == 2

            top_pages = {item["path"]: item for item in body["top_pages"]}
            assert top_pages["/pytest-analytics-news"]["pageviews"] == 2
            assert top_pages["/pytest-analytics-news"]["visitors"] == 2
            assert top_pages["/pytest-analytics-jobs"]["pageviews"] == 1

            referrers = {item["host"]: item for item in body["referrers"]}
            assert referrers["google.com"]["category"] == "search"
            assert referrers["m.facebook.com"]["category"] == "social"

            categories = {item["label"]: item for item in body["referrer_categories"]}
            assert categories["direct"]["pageviews"] == 1
            assert categories["search"]["pageviews"] == 1
            assert categories["social"]["pageviews"] == 1

            countries = {item["label"]: item for item in body["countries"]}
            assert countries["IN"]["pageviews"] == 1 and countries["IN"]["visitors"] == 1
            assert body["cities"][0]["city"] == "Agartala"
            assert body["cities"][0]["country"] == "IN"
            assert body["regions"][0]["region"] == "Tripura"

            devices = {item["label"]: item for item in body["devices"]}
            assert devices["desktop"]["pageviews"] == 2
            assert devices["mobile"]["pageviews"] == 1
            browsers = {item["label"]: item for item in body["browsers"]}
            assert browsers["Chrome"]["pageviews"] == 3
            operating_systems = {item["label"]: item for item in body["operating_systems"]}
            assert operating_systems["Windows"]["pageviews"] == 2
            assert operating_systems["Android"]["pageviews"] == 1

            campaigns = {item["source"]: item for item in body["campaigns"]}
            assert campaigns["newsletter"]["medium"] == "email"
            assert campaigns["newsletter"]["campaign"] == "weekly"

            assert len(body["recent"]) == 3
            for row in body["recent"]:
                assert "visitor_hash" not in row and "session_hash" not in row
                assert row["path"].startswith("/pytest-analytics-")
            assert all(not row["path"].endswith("?ignored=1") for row in body["recent"])

            # Verify raw IP/user-agent/client IDs were never persisted.
            db = SessionLocal()
            try:
                stored = db.query(M.AnalyticsEvent).all()
                assert len(stored) == 3
                columns = {column.name for column in M.AnalyticsEvent.__table__.columns}
                assert "ip" not in columns and "user_agent" not in columns
                for row in stored:
                    for value in (row.path, row.title, row.visitor_hash, row.session_hash):
                        assert "visitor-alpha-0001" not in (value or "")
                        assert "Mozilla" not in (value or "")
            finally:
                db.close()

            # Retention cleanup removes only rows older than the configured cutoff.
            db = SessionLocal()
            try:
                old_time = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=90)
                db.add(M.AnalyticsEvent(
                    occurred_at=old_time,
                    day=old_time.date(),
                    path="/pytest-analytics-old",
                    event_type="pageview",
                    visitor_hash="oldvisitorhash",
                    session_hash="oldsessionhash",
                    referrer_category="direct",
                    device="desktop",
                ))
                db.commit()
                removed = analytics_controller.purge_old(db, retention_days=30)
                assert removed["deleted"] == 1
                remaining_paths = {row.path for row in db.query(M.AnalyticsEvent).all()}
                assert "/pytest-analytics-old" not in remaining_paths
                assert "/pytest-analytics-news" in remaining_paths
            finally:
                db.close()
        finally:
            _cleanup()


def test_analytics_daily_series_and_empty_state():
    with TestClient(app) as client:
        _cleanup()
        admin_id = _user(ADMIN_EMAIL, "admin")
        admin_headers = _headers(admin_id, ADMIN_EMAIL, "admin")
        try:
            empty = client.get("/api/admin/analytics/overview?days=30", headers=admin_headers)
            assert empty.status_code == 200
            body = empty.json()
            assert body["totals"]["pageviews"] == 0 and body["totals"]["visitors"] == 0
            assert body["top_pages"] == [] and body["recent"] == []
            assert len(body["daily"]) == 30
            assert all(day["pageviews"] == 0 for day in body["daily"])

            # Days outside the selected window are excluded; range validation is bounded.
            assert client.get("/api/admin/analytics/overview?days=0", headers=admin_headers).status_code == 422
            assert client.get("/api/admin/analytics/overview?days=999", headers=admin_headers).status_code == 422
        finally:
            _cleanup()
