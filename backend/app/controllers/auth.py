"""Authentication and account-session business logic."""
import os

from fastapi import Cookie, Depends, Header, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models as M
from ..database import get_db
from ..utils.auth import decode, hash_pw, needs_rehash, token, verify_pw
from ..utils.facebook_auth import (
    COOKIE as FACEBOOK_STATE_COOKIE,
    COOKIE_PATH as FACEBOOK_STATE_PATH,
    FacebookOAuth,
    configured as facebook_configured,
)
from ..utils.google_auth import (
    COOKIE as GOOGLE_STATE_COOKIE,
    COOKIE_PATH as GOOGLE_STATE_PATH,
    DirectGoogle,
    configured as direct_google_configured,
    mode as google_auth_mode,
)
from ..utils.helpers import dslug
from ..utils.neon_auth import NeonGoogle, configured as neon_auth_configured


def _frontend_url():
    return (os.getenv("FRONTEND_URL") or os.getenv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000")).rstrip("/")


def _cookie_secure():
    return os.getenv("AUTH_COOKIE_SECURE", "").lower() == "true" or _frontend_url().startswith("https://")


def _completion_base(next_path):
    """Send admin sign-ins back to the admin app when one is configured."""
    admin_url = (os.getenv("ADMIN_URL") or "").rstrip("/")
    if admin_url and isinstance(next_path, str) and (
        next_path == "/admin" or next_path.startswith("/admin/")
    ):
        return admin_url
    return _frontend_url()


neon_google = NeonGoogle(_frontend_url, _cookie_secure)
direct_google = DirectGoogle(_frontend_url, _cookie_secure)
facebook_oauth = FacebookOAuth(_frontend_url, _cookie_secure)


def _set_session(resp, user):
    resp.set_cookie(
        "ti_session", token(user), httponly=True, samesite="lax",
        secure=_cookie_secure(), path="/", max_age=30 * 86400,
    )
    return resp


def _user_payload(user):
    return {
        "id": user.id, "email": user.email, "name": user.name, "role": user.role,
        "auth_provider": user.auth_provider or "oauth",
        "email_verified": bool(user.email_verified), "avatar_url": user.avatar_url,
    }


def _auth_json(user):
    return JSONResponse(content={"token": token(user), "user": _user_payload(user)})


def _oauth_response(u):
    return _set_session(_auth_json(u), u)


def providers():
    selected = google_auth_mode()
    return {
        "email": False,
        "google": neon_auth_configured() if selected == 'neon' else direct_google_configured(),
        "facebook": facebook_configured(),
        "google_mode": selected,
        "neon_google_available": neon_auth_configured(),
    }


def diagnostics(db, app):
    if os.getenv("ENVIRONMENT", "development").lower() == "production":
        raise HTTPException(404, "Diagnostics are disabled in production")
    from ..utils.diagnostics import build_diagnostics
    return build_diagnostics(db, app)


def logout():
    r = JSONResponse(content={"ok": True})
    r.delete_cookie("ti_session", path="/")
    return r


_dummy_hash = None


def _burn_password_check(password):
    """Keep failed-login timing close to a real PBKDF2 verification."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = hash_pw("tripura-index-not-a-real-password")
    verify_pw(password, _dummy_hash)


def admin_password_login(db, payload):
    """Email/password sign-in for admin accounts that have a password hash."""
    email = str(payload.get("email") or "").strip().lower()
    password = str(payload.get("password") or "")
    if (
        not email or len(email) > 320 or "@" not in email
        or not password or len(password) > 256
    ):
        raise HTTPException(401, "Invalid email or password")
    user = db.query(M.User).filter(func.lower(M.User.email) == email).first()
    stored = user.password_hash if user else None
    if not stored:
        _burn_password_check(password)
        raise HTTPException(401, "Invalid email or password")
    if not verify_pw(password, stored):
        raise HTTPException(401, "Invalid email or password")
    if user.role != "admin":
        raise HTTPException(403, "Admin access required")
    changed = False
    if needs_rehash(stored):
        user.password_hash = hash_pw(password)
        changed = True
    if not user.email_verified:
        user.email_verified = True
        changed = True
    if changed:
        db.commit()
        db.refresh(user)
    response = JSONResponse(content={"user": _user_payload(user)})
    _set_session(response, user)
    response.headers["Cache-Control"] = "no-store"
    return response


def google_credential_signin(db, payload):
    if google_auth_mode() != 'direct' or not direct_google_configured():
        raise HTTPException(503, "Direct Google sign-in is not enabled")
    cred = payload.get("credential") or payload.get("id_token") or ""
    if not cred:
        raise HTTPException(400, "Missing Google credential")
    info = direct_google.verify(cred)
    u = direct_google.resolve_user(db, info)
    return _oauth_response(u)


# --- Authorization-code flows (Google PKCE + Facebook OAuth) ---
def google_login(db, request, next_path=None):
    if google_auth_mode() == 'neon':
        return neon_google.start(db, next_path or '/account')
    return direct_google.start(db, request, next_path or '/account')


def neon_login(db, next_path=None):
    if not neon_auth_configured():
        raise HTTPException(503, 'Neon sign-in is not configured')
    return neon_google.start(db, next_path or '/account')


def google_callback(db, request, code, state, error, state_cookie, *, exchange, verify):
    err_url = _frontend_url() + "/login?error=oauth_failed"
    try:
        if error or not code:
            raise HTTPException(401, 'oauth_failed')
        u, next_path = direct_google.complete(db, state, state_cookie, code, exchange=exchange, verify=verify)
        from urllib.parse import urlencode
        resp = RedirectResponse(_completion_base(next_path) + '/auth/complete?' + urlencode({'next': next_path}), status_code=303)
        _set_session(resp, u)
    except HTTPException as exc:
        key = 'account_link_required' if exc.status_code == 409 else 'invalid_state' if exc.detail == 'invalid_state' else 'oauth_failed'
        resp = RedirectResponse(_frontend_url() + '/login?error=' + key, status_code=303)
    except Exception:
        resp = RedirectResponse(err_url, status_code=303)
    resp.delete_cookie(GOOGLE_STATE_COOKIE, path=GOOGLE_STATE_PATH)
    resp.headers['Cache-Control'] = 'no-store'
    resp.headers['Referrer-Policy'] = 'no-referrer'
    return resp


def facebook_login(db, request, next_path=None):
    if not facebook_configured():
        raise HTTPException(503, "Facebook sign-in is not configured on the server yet. Set FACEBOOK_CLIENT_ID and FACEBOOK_CLIENT_SECRET.")
    return facebook_oauth.start(db, request, next_path or '/account')


def facebook_callback(db, request, code, state, error, state_cookie):
    err_url = _frontend_url() + "/login?error=oauth_failed"
    try:
        if error or not code:
            raise HTTPException(401, 'oauth_failed')
        u, next_path = facebook_oauth.complete(db, state, state_cookie, code)
        from urllib.parse import urlencode
        resp = RedirectResponse(_completion_base(next_path) + '/auth/complete?' + urlencode({'next': next_path}), status_code=303)
        _set_session(resp, u)
    except HTTPException as exc:
        key = 'account_link_required' if exc.status_code == 409 else 'invalid_state' if exc.detail == 'invalid_state' else 'email_required' if 'valid email' in str(exc.detail) else 'oauth_failed'
        resp = RedirectResponse(_frontend_url() + '/login?error=' + key, status_code=303)
    except Exception:
        resp = RedirectResponse(err_url, status_code=303)
    resp.delete_cookie(FACEBOOK_STATE_COOKIE, path=FACEBOOK_STATE_PATH)
    resp.headers['Cache-Control'] = 'no-store'
    resp.headers['Referrer-Policy'] = 'no-referrer'
    return resp


def current_user(
    authorization: str | None = Header(None),
    ti_session: str | None = Cookie(None),
    db: Session = Depends(get_db),
):
    raw = ""
    if authorization and authorization.startswith("Bearer ") and authorization[7:].strip():
        raw = authorization[7:].strip()
    elif ti_session:
        raw = ti_session
    if not raw:
        raise HTTPException(401, "Login required")
    pay = decode(raw)
    if not pay:
        raise HTTPException(401, "Invalid token")
    u = db.get(M.User, pay["sub"])
    if not u:
        raise HTTPException(401, "User not found")
    return u


def me_payload(u, db):
    return {
        "id": u.id, "email": u.email, "name": u.name, "role": u.role, "lang": u.lang,
        "auth_provider": u.auth_provider or "oauth", "email_verified": bool(u.email_verified),
        "avatar_url": u.avatar_url, "district_slug": dslug(db, u.district_id),
        "google_linked": db.query(M.ExternalIdentity).filter_by(
            user_id=u.id, provider='google' if google_auth_mode() == 'direct' else 'neon_google'
        ).first() is not None,
        "facebook_linked": db.query(M.ExternalIdentity).filter_by(
            user_id=u.id, provider='facebook', issuer='https://www.facebook.com'
        ).first() is not None,
    }


def session_refresh(u):
    response = _oauth_response(u)
    response.headers['Cache-Control'] = 'no-store'
    return response


def google_link(db, request, u):
    if google_auth_mode() != 'direct':
        raise HTTPException(409, 'Direct Google sign-in is not selected')
    if request.headers.get('origin') and request.headers['origin'] != _frontend_url():
        raise HTTPException(403, 'Unexpected sign-in origin')
    redirect = direct_google.start(db, request, '/account', u)
    response = JSONResponse({'url': redirect.headers['location']})
    response.headers.append('set-cookie', redirect.headers['set-cookie'])
    response.headers['Cache-Control'] = 'no-store'
    return response


def facebook_link(db, request, u):
    if not facebook_configured():
        raise HTTPException(503, 'Facebook sign-in is not configured')
    if request.headers.get('origin') and request.headers['origin'] != _frontend_url():
        raise HTTPException(403, 'Unexpected sign-in origin')
    redirect = facebook_oauth.start(db, request, '/account', u)
    response = JSONResponse({'url': redirect.headers['location']})
    response.headers.append('set-cookie', redirect.headers['set-cookie'])
    response.headers['Cache-Control'] = 'no-store'
    return response


def admin_user(u=Depends(current_user)):
    if u.role != 'admin':
        raise HTTPException(403, 'Admin only')
    return u


def google_callback_url(request):
    return direct_google.callback(request)


def google_exchange(code, verifier, redirect_uri):
    return direct_google.exchange_code(code, verifier, redirect_uri)


def google_verify(id_token):
    return direct_google.verify(id_token)
