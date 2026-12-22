"""Neon-hosted Google OAuth bridged to existing Tripura Index sessions.

Neon performs the Google code/PKCE exchange. The callback's session verifier is
redeemed server-to-server and the resulting JWT is verified with PyJWT/JWKS.
Only a browser-bound, single-use database attempt can create/link an app session.
"""
import datetime as dt
import hashlib
import os
import re
import secrets
import threading
import time
from urllib.parse import urlencode, urlsplit
import httpx
import jwt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy.exc import IntegrityError
from sqlalchemy import func
from . import models as M
from .auth import verify_pw

COOKIE = 'ti_neon_state'
COOKIE_PATH = '/api/auth/neon'


def configured():
    return bool(os.getenv('NEON_AUTH_BASE_URL'))


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def safe_next(value):
    value = str(value or '')
    return value if value.startswith('/') and not value.startswith('//') and '\\' not in value and not any(ord(c)<32 for c in value) and len(value)<=1000 else '/account'


class Exchange(BaseModel):
    state: str = Field(min_length=32, max_length=128)
    verifier: SecretStr


class LinkRequest(BaseModel):
    password: SecretStr | None = None


class NeonGoogle:
    identity_provider = 'neon_google'
    provider_id_prefix = 'neon:'

    def legacy_user(self, db, subject):
        return None

    def __init__(self, frontend_url, cookie_secure, *, client=None):
        self.frontend_url, self.cookie_secure = frontend_url, cookie_secure
        self.client = client
        self.keys = {}
        self.lock = threading.Lock()

    @property
    def base(self):
        base = os.getenv('NEON_AUTH_BASE_URL', '').rstrip('/')
        parts = urlsplit(base)
        if parts.scheme != 'https' or not parts.hostname or parts.username or parts.password or parts.query or parts.fragment or parts.port not in (None,443) or not parts.path.endswith('/auth'):
            raise HTTPException(503, 'Neon Google sign-in is not configured correctly')
        return base

    @property
    def origin(self):
        parts = urlsplit(self.base)
        return parts.scheme+'://'+parts.netloc

    def request(self, method, path, **kwargs):
        try:
            if self.client:
                response = self.client.request(method, self.base+path, **kwargs)
            else:
                with httpx.Client(timeout=15, trust_env=False, follow_redirects=False) as client:
                    response = client.request(method, self.base+path, **kwargs)
            if not response.is_success:
                raise HTTPException(503 if response.status_code>=500 or response.status_code==429 else 401, 'Neon sign-in could not be completed. Please try again.')
            if len(response.content)>150_000:
                raise HTTPException(503, 'Unexpected authentication response')
            return response
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, 'The sign-in service is unavailable. Please retry.')

    def start(self, db, next_path='/account', link_user=None):
        state, cookie = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        callback = self.frontend_url()+'/auth/neon/callback?'+urlencode({'state':state})
        response = self.request('POST', '/sign-in/social', headers={'Origin':self.frontend_url()},
            json={'provider':'google','callbackURL':callback,'errorCallbackURL':self.frontend_url()+'/login?error=oauth_failed','disableRedirect':True})
        try: destination = response.json()['url']
        except (KeyError, ValueError, TypeError): raise HTTPException(503, 'Google sign-in did not return a redirect')
        parts = urlsplit(destination)
        if parts.scheme!='https' or parts.netloc not in (urlsplit(self.origin).netloc,'accounts.google.com') or parts.username or parts.password:
            raise HTTPException(503, 'Unexpected sign-in destination')
        now = M.now()
        db.query(M.AuthAttempt).filter(M.AuthAttempt.expires_at < now-dt.timedelta(days=1)).delete(synchronize_session=False)
        db.add(M.AuthAttempt(state_hash=digest(state),cookie_hash=digest(cookie),next_path=safe_next(next_path),
            link_user_id=link_user.id if link_user else None,expires_at=now+dt.timedelta(minutes=10)))
        db.commit()
        result = RedirectResponse(destination, status_code=303)
        result.set_cookie(COOKIE,cookie,httponly=True,samesite='lax',secure=self.cookie_secure(),path=COOKIE_PATH,max_age=600)
        result.headers['Cache-Control']='no-store'
        result.headers['Referrer-Policy']='no-referrer'
        return result

    def verify(self, raw):
        try:
            if not isinstance(raw,str) or len(raw)>16384: raise ValueError()
            header = jwt.get_unverified_header(raw)
            kid = header.get('kid')
            if header.get('alg')!='EdDSA' or not isinstance(kid,str) or len(kid)>200: raise ValueError()
            with self.lock:
                loaded, keys = self.keys.get(self.base,(0,{}))
                if time.monotonic()-loaded>3600 or not keys or (kid not in keys and time.monotonic()-loaded>60):
                    data=self.request('GET','/.well-known/jwks.json').json()
                    keys={k['kid']:k for k in data.get('keys',[]) if k.get('kid') and k.get('kty')=='OKP' and k.get('crv')=='Ed25519'}
                    self.keys[self.base]=(time.monotonic(),keys)
                if kid not in keys: raise ValueError()
                key=jwt.PyJWK.from_dict(keys[kid],algorithm='EdDSA').key
            claims=jwt.decode(raw,key,algorithms=['EdDSA'],issuer=self.origin,audience=self.origin,
                options={'require':['exp','iat','iss','aud','sub']})
            email=claims.get('email')
            if claims.get('emailVerified') is not True or claims.get('banned') is True or not isinstance(email,str) or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email): raise ValueError()
            if not isinstance(claims['sub'],str) or not claims['sub'] or len(claims['sub'])>256 or claims.get('id',claims['sub'])!=claims['sub']: raise ValueError()
            return claims
        except HTTPException: raise
        except Exception: raise HTTPException(401,'Invalid or expired sign-in session')

    def exchange(self, db, state, cookie, verifier):
        now=M.now()
        attempt=db.get(M.AuthAttempt,digest(state))
        if not attempt or not cookie or not secrets.compare_digest(attempt.cookie_hash,digest(cookie)):
            raise HTTPException(401,'Sign-in session expired. Start Google sign-in again.')
        next_path, link_user_id = attempt.next_path, attempt.link_user_id
        updated=db.query(M.AuthAttempt).filter(M.AuthAttempt.state_hash==attempt.state_hash,
            M.AuthAttempt.used_at==None,M.AuthAttempt.expires_at>now).update({'used_at':now},synchronize_session=False)
        db.commit()
        if updated!=1: raise HTTPException(401,'Sign-in session expired. Start Google sign-in again.')
        if not verifier or len(verifier)>8192: raise HTTPException(400,'Missing sign-in verifier')
        response=self.request('GET','/get-session',params={'neon_auth_session_verifier':verifier},headers={'Origin':self.frontend_url()})
        try:
            session=response.json()
            raw=response.headers.get('set-auth-jwt') or (session.get('session') or {}).get('token')
        except (ValueError,TypeError,AttributeError): raise HTTPException(401,'No authenticated session was returned')
        claims=self.verify(raw)
        user=self.resolve_user(db,claims,link_user_id)
        return user,safe_next(next_path)

    def resolve_user(self, db, claims, link_user_id=None):
        provider,issuer,subject=self.identity_provider,self.base,claims['sub']
        identity=db.query(M.ExternalIdentity).filter_by(provider=provider,issuer=issuer,subject=subject).first()
        if identity:
            if link_user_id and identity.user_id!=link_user_id: raise HTTPException(409,'This Google identity is already linked to another account')
            user=db.get(M.User,identity.user_id)
            if not user: raise HTTPException(401,'Account not found')
            return user
        email=claims['email'].strip().lower()
        if link_user_id:
            user=db.get(M.User,link_user_id)
            if not user: raise HTTPException(401,'Account not found')
            if db.query(M.ExternalIdentity).filter_by(user_id=user.id,provider=provider,issuer=issuer).first():
                raise HTTPException(409,'A Google identity is already linked to this account')
            if user.email.strip().lower()==email:
                user.email_verified=True
        else:
            user=self.legacy_user(db,subject)
            if not user and db.query(M.User).filter(func.lower(M.User.email)==email).first():
                raise HTTPException(409,'An account already uses this email. Sign in with your password, then link Google from Account.')
            user=user or M.User(email=email,name=str(claims.get('name') or '')[:120] or None,auth_provider='google',
                provider_id=self.provider_id_prefix+subject,password_hash=None,email_verified=True,role='user')
            try:
                db.add(user);db.flush()
            except IntegrityError:
                db.rollback()
                identity=db.query(M.ExternalIdentity).filter_by(provider=provider,issuer=issuer,subject=subject).first()
                if identity: return db.get(M.User,identity.user_id)
                raise HTTPException(409,'An account already uses this email. Sign in first to link Google.')
        db.add(M.ExternalIdentity(user_id=user.id,provider=provider,issuer=issuer,subject=subject,email=email))
        try: db.commit()
        except IntegrityError:
            db.rollback()
            identity=db.query(M.ExternalIdentity).filter_by(provider=provider,issuer=issuer,subject=subject).first()
            if identity and (not link_user_id or identity.user_id==link_user_id): return db.get(M.User,identity.user_id)
            raise HTTPException(409,'Account linking changed. Please sign in again.')
        db.refresh(user)
        return user


def make_router(service,get_db,current_user,auth_json,set_session):
    router=APIRouter(prefix='/api/auth/neon',tags=['authentication'])

    @router.post('/exchange')
    def exchange(payload:Exchange,request:Request,ti_neon_state:str|None=Cookie(None),db=Depends(get_db)):
        origin=request.headers.get('origin')
        if origin and origin!=service.frontend_url(): raise HTTPException(403,'Unexpected sign-in origin')
        try:
            user,destination=service.exchange(db,payload.state,ti_neon_state,payload.verifier.get_secret_value())
            response=auth_json(user)
            # Preserve the existing app token/user response contract.
            import json
            body=json.loads(response.body);body['next_path']=destination
            response=JSONResponse(content=body)
            set_session(response,user)
        except HTTPException as exc:
            response=JSONResponse(status_code=exc.status_code,content={'detail':exc.detail})
        response.delete_cookie(COOKIE,path=COOKIE_PATH)
        response.headers['Cache-Control']='no-store'
        response.headers['Referrer-Policy']='no-referrer'
        return response

    @router.post('/link')
    def link(payload:LinkRequest,request:Request,user=Depends(current_user),db=Depends(get_db)):
        if request.headers.get('origin') and request.headers['origin']!=service.frontend_url(): raise HTTPException(403,'Unexpected sign-in origin')
        if user.auth_provider=='local' and (not payload.password or not verify_pw(payload.password.get_secret_value(),user.password_hash)):
            raise HTTPException(401,'Enter your current password to link Google')
        redirect=service.start(db,'/account',user)
        # JSON allows the browser to initiate the flow using its app auth header.
        response=JSONResponse({'url':redirect.headers['location']})
        response.headers.append('set-cookie',redirect.headers['set-cookie'])
        response.headers['Cache-Control']='no-store'
        return response

    return router
