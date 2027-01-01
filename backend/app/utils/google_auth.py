"""Google web-server OAuth with PKCE, durable browser binding and app identities."""
import base64
import hashlib
import datetime as dt
import os
import re
import secrets
from urllib.parse import urlencode, urlsplit
import httpx
import jwt
from fastapi import HTTPException
from fastapi.responses import RedirectResponse
from .. import models as M
from .neon_auth import NeonGoogle, digest, safe_next

COOKIE = 'ti_google_state'
COOKIE_PATH = '/api/auth/google'


def mode():
    selected = os.getenv('GOOGLE_AUTH_MODE', 'auto').lower()
    if selected not in ('auto', 'direct', 'neon'):
        raise RuntimeError('GOOGLE_AUTH_MODE must be auto, direct or neon')
    return ('neon' if os.getenv('NEON_AUTH_BASE_URL') else 'direct') if selected == 'auto' else selected


def configured():
    return bool(os.getenv('GOOGLE_CLIENT_ID') and os.getenv('GOOGLE_CLIENT_SECRET'))


class DirectGoogle(NeonGoogle):
    identity_provider = 'google'
    provider_id_prefix = 'google:'

    def __init__(self, frontend_url, cookie_secure):
        super().__init__(frontend_url, cookie_secure)
        self.jwks = jwt.PyJWKClient('https://www.googleapis.com/oauth2/v3/certs', lifespan=3600, timeout=10)

    @property
    def base(self):
        return 'https://accounts.google.com'

    def legacy_user(self, db, subject):
        return db.query(M.User).filter(M.User.auth_provider == 'google', M.User.provider_id.in_([subject, 'google:'+subject])).first()

    def callback(self, request):
        target = os.getenv('GOOGLE_CALLBACK_URL') or str(request.base_url).rstrip('/')+'/api/auth/google/callback'
        parts = urlsplit(target)
        if parts.username or parts.password or parts.query or parts.fragment or not parts.hostname or (parts.scheme != 'https' and not (parts.scheme == 'http' and parts.hostname in ('localhost', '127.0.0.1'))):
            raise HTTPException(503, 'Configure a valid Google callback URL')
        return target

    def start(self, db, request, next_path='/account', link_user=None):
        if not configured():
            raise HTTPException(503, 'Google client credentials are not configured')
        state, cookie, nonce, verifier = (secrets.token_urlsafe(32) for _ in range(4))
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
        redirect_uri = self.callback(request)
        now = M.now()
        db.query(M.GoogleAuthAttempt).filter(M.GoogleAuthAttempt.expires_at < now-dt.timedelta(days=1)).delete(synchronize_session=False)
        db.add(M.GoogleAuthAttempt(state_hash=digest(state), cookie_hash=digest(cookie), nonce_hash=digest(nonce),
            verifier=verifier, redirect_uri=redirect_uri, next_path=safe_next(next_path), link_user_id=link_user.id if link_user else None, expires_at=now+dt.timedelta(minutes=10)))
        db.commit()
        query = urlencode({'client_id':os.environ['GOOGLE_CLIENT_ID'], 'redirect_uri':redirect_uri, 'response_type':'code',
            'scope':'openid email profile', 'state':state, 'nonce':nonce, 'code_challenge':challenge,
            'code_challenge_method':'S256', 'prompt':'select_account'})
        response = RedirectResponse('https://accounts.google.com/o/oauth2/v2/auth?'+query, status_code=303)
        response.set_cookie(COOKIE,cookie,httponly=True,samesite='lax',secure=self.cookie_secure(),path=COOKIE_PATH,max_age=600)
        response.headers['Cache-Control']='no-store'
        response.headers['Referrer-Policy']='no-referrer'
        return response

    def exchange_code(self, code, verifier, redirect_uri):
        try:
            response=httpx.post('https://oauth2.googleapis.com/token',data={'client_id':os.environ['GOOGLE_CLIENT_ID'],
                'client_secret':os.environ['GOOGLE_CLIENT_SECRET'],'code':code,'code_verifier':verifier,
                'redirect_uri':redirect_uri,'grant_type':'authorization_code'},timeout=20,trust_env=False)
            response.raise_for_status()
            return response.json()
        except (httpx.HTTPError,ValueError,KeyError):
            raise HTTPException(401,'Google could not complete sign-in. Please start again.')

    def verify(self, raw):
        try:
            if not isinstance(raw,str) or len(raw)>16384: raise ValueError()
            header=jwt.get_unverified_header(raw)
            if header.get('alg')!='RS256' or not isinstance(header.get('kid'),str) or not 1<=len(header['kid'])<=200: raise ValueError()
            with self.lock:
                key=self.jwks.get_signing_key_from_jwt(raw).key
            claims=jwt.decode(raw,key,algorithms=['RS256'],audience=os.environ['GOOGLE_CLIENT_ID'],
                issuer=['https://accounts.google.com','accounts.google.com'],options={'require':['exp','iat','iss','aud','sub']})
            if claims.get('azp',os.environ['GOOGLE_CLIENT_ID'])!=os.environ['GOOGLE_CLIENT_ID']: raise ValueError()
            if claims.get('email_verified') is not True or not isinstance(claims['sub'],str) or not 1<=len(claims['sub'])<=256: raise ValueError()
            if not isinstance(claims.get('email'),str) or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',claims['email']): raise ValueError()
            return claims
        except Exception:
            raise HTTPException(401,'Invalid or expired Google sign-in token')

    def complete(self, db, state, cookie, code, *, exchange=None, verify=None):
        if not state or len(state)>128 or not cookie or len(cookie)>128:
            raise HTTPException(401,'invalid_state')
        attempt=db.get(M.GoogleAuthAttempt,digest(state))
        if not attempt or not secrets.compare_digest(attempt.cookie_hash,digest(cookie)):
            raise HTTPException(401,'invalid_state')
        nonce_hash, verifier, redirect_uri = attempt.nonce_hash, attempt.verifier, attempt.redirect_uri
        next_path, link_user_id = attempt.next_path, attempt.link_user_id
        updated=db.query(M.GoogleAuthAttempt).filter(M.GoogleAuthAttempt.state_hash==attempt.state_hash,
            M.GoogleAuthAttempt.used_at==None,M.GoogleAuthAttempt.expires_at>M.now()).update({'used_at':M.now(),'verifier':''},synchronize_session=False)
        db.commit()
        if updated!=1: raise HTTPException(401,'invalid_state')
        if not isinstance(code,str) or not code or len(code)>8192: raise HTTPException(400,'Missing Google code')
        tokens=(exchange or self.exchange_code)(code,verifier,redirect_uri)
        claims=(verify or self.verify)(tokens.get('id_token'))
        nonce=claims.get('nonce')
        if not isinstance(nonce,str) or not secrets.compare_digest(nonce_hash,digest(nonce)):
            raise HTTPException(401,'Google sign-in nonce did not match')
        return self.resolve_user(db,claims,link_user_id),safe_next(next_path)
