import base64
import io
import os
import sys
from types import SimpleNamespace

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_tripura.db")
os.environ.setdefault("ENABLE_SCHEDULER", "false")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi.testclient import TestClient
from PIL import Image

from app.auth import token
from app.main import SessionLocal, app
from app import models as M


def _admin_client():
    db = SessionLocal()
    user = db.query(M.User).filter_by(role="admin").first()
    if not user:
        user = M.User(email="content-admin@test.in", name="Content Admin", role="admin", auth_provider="google", email_verified=True)
        db.add(user)
        db.commit()
        db.refresh(user)
    headers = {"Authorization": "Bearer " + token(SimpleNamespace(id=user.id, email=user.email, role="admin"))}
    db.close()
    return TestClient(app), headers, user.id


def _png_bytes():
    buffer = io.BytesIO()
    Image.new("RGB", (64, 64), (183, 54, 31)).save(buffer, format="PNG")
    return buffer.getvalue()


def test_admin_content_endpoints_require_admin_role():
    client = TestClient(app)
    client.cookies.clear()
    for path in ("/api/admin/meta", "/api/admin/news", "/api/admin/jobs", "/api/admin/ads", "/api/admin/users", "/api/admin/logs"):
        assert client.get(path).status_code == 401, path

    db = SessionLocal()
    user = M.User(email="non-admin-content@test.in", name="Non Admin", role="user", auth_provider="google", email_verified=True)
    db.add(user)
    db.commit()
    uid = user.id
    db.close()
    headers = {"Authorization": "Bearer " + token(SimpleNamespace(id=uid, email="non-admin-content@test.in", role="user"))}
    try:
        assert client.get("/api/admin/news", headers=headers).status_code == 403
        assert client.post("/api/admin/news", headers=headers, json={"title": "x", "source_url": "https://example.com"}).status_code == 403
    finally:
        db = SessionLocal()
        row = db.get(M.User, uid)
        if row:
            db.delete(row)
            db.commit()
        db.close()


def test_admin_news_crud_search_and_image_pipeline():
    client, headers, _ = _admin_client()
    with client:
        meta = client.get("/api/admin/meta", headers=headers)
        assert meta.status_code == 200
        body = meta.json()
        assert "districts" in body and "news_categories" in body and "sources" in body and "advertisers" in body
        district = body["districts"][0]["value"]

        title = "Admin content fixture story"
        created = client.post("/api/admin/news", headers=headers, json={
            "title": title,
            "source_url": "https://example.com/admin-fixture-story",
            "status": "pending",
            "publisher": "Fixture Publisher",
            "section": "local",
            "district_slug": district,
            "is_top": False,
            "summary": "Fixture summary for admin CRUD coverage.",
            "organizations": "Fixture Org, Second Org",
        })
        assert created.status_code == 201, created.text
        record = created.json()
        news_id = record["id"]
        assert record["slug"].startswith("admin-content-fixture-story")
        assert record["district_slug"] == district

        try:
            listing = client.get("/api/admin/news", headers=headers, params={"q": title, "status": "pending", "district": district})
            assert listing.status_code == 200
            assert any(row["id"] == news_id for row in listing.json()["items"])

            patched = client.patch(f"/api/admin/news/{news_id}", headers=headers, json={
                "status": "published",
                "title": title + " updated",
                "section": "top",
                "is_top": True,
            })
            assert patched.status_code == 200, patched.text
            assert patched.json()["status"] == "published"
            assert patched.json()["is_top"] is True
            assert patched.json()["published_at"] is not None

            bad_image = client.post(
                f"/api/admin/news/{news_id}/image/upload", headers=headers,
                files={"file": ("bad.png", b"not an image", "image/png")},
            )
            assert bad_image.status_code == 400

            upload = client.post(
                f"/api/admin/news/{news_id}/image/upload", headers=headers,
                files={"file": ("publisher.png", _png_bytes(), "image/png")},
                data={"credit": "Photo: Fixture Publisher", "source_url": "https://example.com/admin-fixture-story"},
            )
            assert upload.status_code == 200, upload.text
            detail = upload.json()
            assert detail["has_stored_image"] is True
            assert detail["stored_image"]["content_type"] == "image/png"
            assert detail["image_credit"] == "Photo: Fixture Publisher"

            image_response = client.get(f"/api/admin/news/{news_id}/image", headers=headers)
            assert image_response.status_code == 200
            assert image_response.headers["content-type"].startswith("image/png")
            assert image_response.content.startswith(b"\x89PNG")

            removed = client.delete(f"/api/admin/news/{news_id}/image", headers=headers)
            assert removed.status_code == 200
            assert removed.json()["has_stored_image"] is False
        finally:
            deleted = client.delete(f"/api/admin/news/{news_id}", headers=headers)
            assert deleted.status_code == 200
        assert client.get(f"/api/admin/news/{news_id}", headers=headers).status_code == 404
    # clean uploaded bytes should be gone with the record
    db = SessionLocal()
    assert db.get(M.NewsImage, news_id) is None
    db.close()


def test_admin_jobs_ads_and_content_crud():
    client, headers, admin_id = _admin_client()
    with client:
        job = client.post("/api/admin/jobs", headers=headers, json={
            "title": "Admin fixture recruitment",
            "organization": "Fixture Board",
            "job_type": "government",
            "status": "pending",
            "application_start": "2030-01-01",
            "deadline": "2030-01-31",
            "vacancies": 4,
            "job_category": "tripura-government",
            "source_url": "https://example.com/admin-fixture-job",
        })
        assert job.status_code == 201, job.text
        job_id = job.json()["id"]
        assert job.json()["deadline"] == "2030-01-31"
        assert job.json()["job_category"] == "tripura-government"
        try:
            calendar = client.get("/api/admin/jobs/" + job_id, headers=headers).json()["calendar_events"]
            assert calendar and any(event["kind"] == "closing" for event in calendar)
            updated = client.patch(f"/api/admin/jobs/{job_id}", headers=headers, json={"deadline": "2030-02-15", "status": "published"})
            assert updated.status_code == 200, updated.text
            assert updated.json()["deadline"] == "2030-02-15"
            assert any(update["field"] == "deadline" for update in updated.json()["updates"])
            bad = client.patch(f"/api/admin/jobs/{job_id}", headers=headers, json={"deadline": "2029-12-31"})
            assert bad.status_code == 400
        finally:
            assert client.delete(f"/api/admin/jobs/{job_id}", headers=headers).status_code == 200

        ad = client.post("/api/admin/ads", headers=headers, json={
            "title": "Admin fixture offer",
            "business_name": "Fixture Traders",
            "advertiser_email": "fixture@example.com",
            "plan": "standard",
            "placement": "homepage",
            "status": "pending",
            "description": "Fixture advertisement",
            "valid_from": "2030-01-01",
            "valid_to": "2030-12-31",
        })
        assert ad.status_code == 201, ad.text
        ad_record = ad.json()
        ad_id = ad_record["id"]
        advertiser_id = ad_record["advertiser_id"]
        try:
            assert ad_record["business_name"] == "Fixture Traders"
            assert ad_record["advertiser_email"] == "fixture@example.com"
            assert client.patch(f"/api/admin/ads/{ad_id}", headers=headers, json={"status": "approved"}).status_code == 200
            blocked = client.delete(f"/api/admin/advertisers/{advertiser_id}", headers=headers)
            assert blocked.status_code == 409
            advertiser = client.get(f"/api/admin/advertisers/{advertiser_id}", headers=headers)
            assert advertiser.status_code == 200 and advertiser.json()["ads_count"] == 1
        finally:
            assert client.delete(f"/api/admin/ads/{ad_id}", headers=headers).status_code == 200
            assert client.delete(f"/api/admin/advertisers/{advertiser_id}", headers=headers).status_code == 200

        education = client.post("/api/admin/education", headers=headers, json={"title": "Admin fixture admission", "status": "published"})
        assert education.status_code == 201, education.text
        education_id = education.json()["id"]
        assert client.patch(f"/api/admin/education/{education_id}", headers=headers, json={"title": "Admin fixture admission updated"}).status_code == 200
        assert client.delete(f"/api/admin/education/{education_id}", headers=headers).status_code == 200

        scheme = client.post("/api/admin/schemes", headers=headers, json={"title": "Admin fixture scheme", "official_url": "https://example.com/scheme"})
        assert scheme.status_code == 201, scheme.text
        scheme_id = scheme.json()["id"]
        assert client.delete(f"/api/admin/schemes/{scheme_id}", headers=headers).status_code == 200

        event = client.post("/api/admin/events", headers=headers, json={"title": "Admin fixture event", "starts_at": "2030-04-01T10:00:00Z", "venue": "Agartala"})
        assert event.status_code == 201, event.text
        event_id = event.json()["id"]
        assert client.delete(f"/api/admin/events/{event_id}", headers=headers).status_code == 200

        spot = client.post("/api/admin/tourism", headers=headers, json={"title": "Admin fixture spot", "source_url": "https://example.com/spot"})
        assert spot.status_code == 201, spot.text
        spot_id = spot.json()["id"]
        assert client.delete(f"/api/admin/tourism/{spot_id}", headers=headers).status_code == 200

        category = client.post("/api/admin/categories", headers=headers, json={"kind": "news", "name": "Admin fixture category"})
        assert category.status_code == 201, category.text
        category_id = category.json()["id"]
        assert client.get(f"/api/admin/categories/{category_id}", headers=headers).status_code == 200
        assert client.delete(f"/api/admin/categories/{category_id}", headers=headers).status_code == 200

        district = client.post("/api/admin/districts", headers=headers, json={"name": "Admin Fixture District"})
        assert district.status_code == 201, district.text
        district_id = district.json()["id"]
        try:
            assert client.delete(f"/api/admin/districts/{district_id}", headers=headers).status_code == 200
        except Exception:
            client.delete(f"/api/admin/districts/{district_id}", headers=headers)
            raise

        users = client.get("/api/admin/users", headers=headers)
        assert users.status_code == 200 and users.json()["total"] >= 1
        me = client.get(f"/api/admin/users/{admin_id}", headers=headers)
        assert me.status_code == 200 and me.json()["role"] == "admin"
        assert "password_hash" not in me.json()
        assert client.delete(f"/api/admin/users/{admin_id}", headers=headers).status_code == 400
        assert client.patch(f"/api/admin/users/{admin_id}", headers=headers, json={"role": "user"}).status_code == 400

        logs = client.get("/api/admin/logs", headers=headers)
        assert logs.status_code == 200 and "items" in logs.json()
