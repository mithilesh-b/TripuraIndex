"""Facebook Login OAuth with durable browser binding and app identities."""
import datetime as dt
import os
import secrets
from urllib.parse import urlencode, urlsplit
import httpx
from fastapi import HTTPException
from fastapi.responses import RedirectResponse
from .. import models as M
from .neon_auth import digest, safe_next
from .oauth_identity import resolve_oauth_user, valid_email

COOKIE = 'ti_facebook_state'
COOKIE_PATH = '/api/auth/facebook'
ISSUER = 'https://www.facebook.com'


def _env(*names):
    for name in names:
        value = os.getenv(name, '').strip()
        if value:
            return value
    return ''


def client_id():
    return _env('FACEBOOK_CLIENT_ID', 'FACEBOOK_APP_ID')


def client_secret():
    return _env('FACEBOOK_CLIENT_SECRET', 'FACEBOOK_APP_SECRET')


def configured():
    return bool(client_id() and client_secret())


def graph_version():
    value = os.getenv('FACEBOOK_GRAPH_VERSION', 'v21.0').strip()
    return value if value.startswith('v') else 'v' + value


class FacebookOAuth:
    provider = 'facebook'

    def __init__(self, frontend_url, cookie_secure):
        self.frontend_url = frontend_url
        self.cookie_secure = cookie_secure

    def callback(self, request):
        target = os.getenv('FACEBOOK_CALLBACK_URL') or str(request.base_url).rstrip('/') + '/api/auth/facebook/callback'
        parts = urlsplit(target)
        if parts.username or parts.password or parts.query or parts.fragment or not parts.hostname or (
            parts.scheme != 'https' and not (parts.scheme == 'http' and parts.hostname in ('localhost', '127.0.0.1'))
        ):
            raise HTTPException(503, 'Configure a valid Facebook callback URL')
        return target

    def start(self, db, request, next_path='/account', link_user=None):
        if not configured():
            raise HTTPException(503, 'Facebook client credentials are not configured')
        state, cookie = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        redirect_uri = self.callback(request)
        now = M.now()
        db.query(M.FacebookAuthAttempt).filter(M.FacebookAuthAttempt.expires_at < now - dt.timedelta(days=1)).delete(synchronize_session=False)
        db.add(M.FacebookAuthAttempt(
            state_hash=digest(state), cookie_hash=digest(cookie), redirect_uri=redirect_uri,
            next_path=safe_next(next_path), link_user_id=link_user.id if link_user else None,
            expires_at=now + dt.timedelta(minutes=10),
        ))
        db.commit()
        query = urlencode({
            'client_id': client_id(), 'redirect_uri': redirect_uri, 'state': state,
            'response_type': 'code', 'scope': 'email,public_profile',
        })
        response = RedirectResponse(f'https://www.facebook.com/{graph_version()}/dialog/oauth?' + query, status_code=303)
        response.set_cookie(COOKIE, cookie, httponly=True, samesite='lax', secure=self.cookie_secure(), path=COOKIE_PATH, max_age=600)
        response.headers['Cache-Control'] = 'no-store'
        response.headers['Referrer-Policy'] = 'no-referrer'
        return response

    def exchange_code(self, code, redirect_uri):
        graph = f'https://graph.facebook.com/{graph_version()}'
        try:
            token_response = httpx.get(graph + '/oauth/access_token', params={
                'client_id': client_id(), 'client_secret': client_secret(),
                'redirect_uri': redirect_uri, 'code': code,
            }, timeout=20, trust_env=False)
            token_response.raise_for_status()
            access_token = token_response.json().get('access_token')
            if not isinstance(access_token, str) or not access_token:
                raise ValueError('missing access token')
            profile_response = httpx.get(graph + '/me', params={
                'fields': 'id,name,email,picture.type(large)', 'access_token': access_token,
            }, timeout=20, trust_env=False)
            profile_response.raise_for_status()
            profile = profile_response.json()
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise HTTPException(401, 'Facebook could not complete sign-in. Please start again.')
        subject = profile.get('id')
        if not isinstance(subject, str) or not subject or len(subject) > 256:
            raise HTTPException(401, 'Facebook did not return a valid account identifier')
        email = valid_email(profile.get('email'))
        picture = ((profile.get('picture') or {}).get('data') or {}).get('url')
        return {'sub': subject, 'email': email, 'name': profile.get('name'), 'picture': picture if isinstance(picture, str) else None}

    def complete(self, db, state, cookie, code, exchange=None):
        if not state or len(state) > 128 or not cookie or len(cookie) > 128:
            raise HTTPException(401, 'invalid_state')
        attempt = db.get(M.FacebookAuthAttempt, digest(state))
        if not attempt or not secrets.compare_digest(attempt.cookie_hash, digest(cookie)):
            raise HTTPException(401, 'invalid_state')
        redirect_uri, next_path, link_user_id = attempt.redirect_uri, attempt.next_path, attempt.link_user_id
        updated = db.query(M.FacebookAuthAttempt).filter(
            M.FacebookAuthAttempt.state_hash == attempt.state_hash,
            M.FacebookAuthAttempt.used_at == None, M.FacebookAuthAttempt.expires_at > M.now(),
        ).update({'used_at': M.now()}, synchronize_session=False)
        db.commit()
        if updated != 1:
            raise HTTPException(401, 'invalid_state')
        if not isinstance(code, str) or not code or len(code) > 8192:
            raise HTTPException(400, 'Missing Facebook code')
        profile = (exchange or self.exchange_code)(code, redirect_uri)

        def legacy_user(db):
            return db.query(M.User).filter(
                M.User.auth_provider == 'facebook',
                M.User.provider_id.in_([profile['sub'], 'facebook:' + profile['sub']]),
            ).first()

        user = resolve_oauth_user(
            db, provider=self.provider, issuer=ISSUER, subject=profile['sub'],
            email=profile['email'], name=profile.get('name'), avatar=profile.get('picture'),
            link_user_id=link_user_id, legacy_user=legacy_user, provider_id='facebook:' + profile['sub'],
        )
        return user, safe_next(next_path)
