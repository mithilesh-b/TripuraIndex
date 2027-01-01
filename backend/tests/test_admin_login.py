"""Admin email/password login: admin-only, cookie session, no public password login."""
import os
import sys

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_tripura.db")
os.environ.setdefault("ENABLE_SCHEDULER", "false")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi.testclient import TestClient  # noqa: E402

from app import models as M  # noqa: E402
from app.auth import hash_pw  # noqa: E402
from app.main import SessionLocal, app  # noqa: E402


ADMIN_EMAIL = "admin-password-test@test.in"
USER_EMAIL = "user-password-test@test.in"
OAUTH_EMAIL = "oauth-password-test@test.in"
PASSWORD = "Correct-Horse-1!"


def _cleanup():
    db = SessionLocal()
    try:
        db.query(M.User).filter(M.User.email.in_([ADMIN_EMAIL, USER_EMAIL, OAUTH_EMAIL])).delete(synchronize_session=False)
        db.commit()
    finally:
        db.close()


def test_admin_password_login_is_admin_only_and_sets_cookie_session():
    with TestClient(app) as client:
        _cleanup()
        db = SessionLocal()
        try:
            db.add_all([
                M.User(email=ADMIN_EMAIL, name="Password Admin", password_hash=hash_pw(PASSWORD),
                       auth_provider="local", email_verified=False, role="admin"),
                M.User(email=USER_EMAIL, name="Password User", password_hash=hash_pw(PASSWORD),
                       auth_provider="local", email_verified=True, role="user"),
                M.User(email=OAUTH_EMAIL, name="OAuth Admin", password_hash=None,
                       auth_provider="google", email_verified=True, role="admin"),
            ])
            db.commit()
        finally:
            db.close()

        try:
            # Public password endpoints remain disabled; providers still reports email: false.
            assert client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": PASSWORD}).status_code in (404, 405)
            providers = client.get("/api/auth/providers")
            assert providers.status_code == 200 and providers.json()["email"] is False

            wrong = client.post("/api/auth/admin/login", json={"email": ADMIN_EMAIL, "password": "wrong-password"})
            assert wrong.status_code == 401 and wrong.json()["detail"] == "Invalid email or password"
            assert "ti_session=" not in wrong.headers.get("set-cookie", "")

            unknown = client.post("/api/auth/admin/login", json={"email": "nobody@test.in", "password": PASSWORD})
            assert unknown.status_code == 401

            oauth_only = client.post("/api/auth/admin/login", json={"email": OAUTH_EMAIL, "password": PASSWORD})
            assert oauth_only.status_code == 401

            non_admin = client.post("/api/auth/admin/login", json={"email": USER_EMAIL, "password": PASSWORD})
            assert non_admin.status_code == 403
            assert "ti_session=" not in non_admin.headers.get("set-cookie", "")

            # Email lookup is case-insensitive, response is cookie-only (no token in body) and no-store.
            ok = client.post("/api/auth/admin/login", json={"email": ADMIN_EMAIL.upper(), "password": PASSWORD})
            assert ok.status_code == 200, ok.text
            assert "ti_session=" in ok.headers.get("set-cookie", "")
            assert ok.headers.get("cache-control") == "no-store"
            body = ok.json()
            assert body["user"]["email"] == ADMIN_EMAIL
            assert body["user"]["role"] == "admin"
            assert body["user"]["email_verified"] is True
            assert "token" not in body

            session = client.post("/api/auth/session", json={})
            assert session.status_code == 200
            assert session.json()["user"]["email"] == ADMIN_EMAIL

            assert client.post("/api/auth/logout").status_code == 200
            assert client.post("/api/auth/session", json={}).status_code == 401

            # Validation errors are bounded by the request model.
            too_long = client.post("/api/auth/admin/login", json={"email": ADMIN_EMAIL, "password": "x" * 257})
            assert too_long.status_code == 422
        finally:
            _cleanup()
