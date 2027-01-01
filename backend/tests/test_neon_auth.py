import base64
import datetime as dt
import json
import time
from urllib.parse import urlsplit,parse_qs
import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding,PublicFormat
from fastapi import FastAPI,Depends,HTTPException,Request
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app import models as M
from app.auth import hash_pw,verify_pw,token,decode
from app.neon_auth import NeonGoogle,make_router,COOKIE,digest,safe_next

BASE='https://project.neonauth.example/neondb/auth'
ORIGIN='https://project.neonauth.example'


@pytest.fixture
def flow(tmp_path,monkeypatch):
    monkeypatch.setenv('NEON_AUTH_BASE_URL',BASE)
    engine=create_engine('sqlite:///'+str(tmp_path/'auth.db'),connect_args={'check_same_thread':False})
    M.Base.metadata.create_all(engine);sessions=sessionmaker(bind=engine,autoflush=False)
    key=Ed25519PrivateKey.generate()
    jwk={'kid':'neon-key','kty':'OKP','crv':'Ed25519','alg':'EdDSA',
        'x':base64.urlsafe_b64encode(key.public_key().public_bytes(Encoding.Raw,PublicFormat.Raw)).decode().rstrip('=')}
    claims={'sub':'neon-user','id':'neon-user','email':'person@example.com','emailVerified':True,
        'name':'Google Person','role':'admin','iat':int(time.time()),'exp':int(time.time())+300,'iss':ORIGIN,'aud':ORIGIN}
    state={'starts':[],'session_reads':0,'override':{}}
    def handler(request):
        if request.url.path.endswith('/sign-in/social'):
            body=json.loads(request.content);state['starts'].append(body)
            assert body['provider']=='google'
            return httpx.Response(200,json={'url':ORIGIN+'/oauth/google','redirect':True})
        if request.url.path.endswith('/.well-known/jwks.json'): return httpx.Response(200,json={'keys':[jwk]})
        if request.url.path.endswith('/get-session'):
            state['session_reads']+=1
            assert request.url.params['neon_auth_session_verifier']=='verified-once'
            raw=jwt.encode({**claims,**state['override']},key,algorithm='EdDSA',headers={'kid':'neon-key'})
            return httpx.Response(200,json={'user':{'id':claims['sub']},'session':{'token':raw}})
        raise AssertionError('Unexpected authentication request')
    transport=httpx.Client(transport=httpx.MockTransport(handler))
    service=NeonGoogle(lambda:'http://localhost:3000',lambda:False,client=transport)
    def db_dep():
        with sessions() as db: yield db
    def current(request:Request,db=Depends(db_dep)):
        raw=request.headers.get('authorization','').removeprefix('Bearer ')
        payload=decode(raw)
        if not payload: raise HTTPException(401)
        user=db.get(M.User,payload['sub'])
        if not user: raise HTTPException(401)
        return user
    def auth_json(user): return JSONResponse({'token':token(user),'user':{'id':user.id,'role':user.role,'email':user.email}})
    def set_session(response,user): response.set_cookie('ti_session',token(user),httponly=True);return response
    app=FastAPI();app.include_router(make_router(service,db_dep,current,auth_json,set_session))
    @app.get('/start')
    def start(next:str='/account',db=Depends(db_dep)): return service.start(db,next)
    with TestClient(app) as client:
        yield client,sessions,service,state,claims,key
    transport.close();engine.dispose()


def begin(client,state,next='/account'):
    response=client.get('/start',params={'next':next},follow_redirects=False)
    assert response.status_code==303
    assert 'HttpOnly' in response.headers['set-cookie'] and response.headers['cache-control']=='no-store'
    nonce=parse_qs(urlsplit(state['starts'][-1]['callbackURL']).query)['state'][0]
    assert nonce!=client.cookies.get(COOKIE)
    return {'state':nonce,'verifier':'verified-once'}


def test_neon_google_login_creates_one_user_and_ignores_provider_roles(flow):
    client,sessions,_,state,_,_=flow
    payload=begin(client,state,'/jobs?category=teaching')
    response=client.post('/api/auth/neon/exchange',json=payload,headers={'Origin':'http://localhost:3000'})
    assert response.status_code==200 and response.json()['user']['role']=='user'
    assert response.json()['next_path']=='/jobs?category=teaching'
    assert 'HttpOnly' in response.headers['set-cookie']
    assert client.post('/api/auth/neon/exchange',json=payload).status_code==401
    second=client.post('/api/auth/neon/exchange',json=begin(client,state))
    assert second.status_code==200 and second.json()['user']['id']==response.json()['user']['id']
    with sessions() as db:
        assert db.query(M.User).count()==1 and db.query(M.ExternalIdentity).count()==1
        assert db.query(M.User).one().password_hash is None
        assert db.query(M.AuthAttempt).filter(M.AuthAttempt.used_at!=None).count()==2


def test_neon_callback_requires_browser_binding_and_allowed_origin(flow):
    client,sessions,_,state,_,_=flow
    payload=begin(client,state)
    assert client.post('/api/auth/neon/exchange',json=payload,headers={'Origin':'https://evil.example'}).status_code==403
    cookie=client.cookies.get(COOKIE);client.cookies.clear()
    assert client.post('/api/auth/neon/exchange',json=payload).status_code==401
    assert state['session_reads']==0
    with sessions() as db: assert db.query(M.AuthAttempt).one().used_at is None
    client.cookies.set(COOKIE,cookie,path='/api/auth/neon')
    assert client.post('/api/auth/neon/exchange',json=payload).status_code==200


@pytest.mark.parametrize('override',[
    {'iss':'https://evil.example'},{'aud':'another-app'},{'exp':1},
    {'emailVerified':False},{'emailVerified':'true'},{'banned':True},{'id':'different-user'},
])
def test_neon_rejects_invalid_or_unverified_identity(flow,override):
    client,sessions,_,state,_,_=flow
    state['override']=override
    result=client.post('/api/auth/neon/exchange',json=begin(client,state))
    assert result.status_code==401
    with sessions() as db: assert db.query(M.User).count()==0


def test_neon_rejects_wrong_signing_key_and_disallowed_algorithm(flow):
    _,_,service,_,claims,_=flow
    wrong=jwt.encode(claims,Ed25519PrivateKey.generate(),algorithm='EdDSA',headers={'kid':'neon-key'})
    with pytest.raises(HTTPException) as exc: service.verify(wrong)
    assert exc.value.status_code==401
    with pytest.raises(HTTPException): service.verify(jwt.encode(claims,'a'*64,algorithm='HS256',headers={'kid':'neon-key'}))


def test_existing_local_admin_is_adopted_by_verified_google_email(flow):
    client,sessions,_,state,claims,_=flow
    password=hash_pw('correct-password')
    with sessions() as db:
        user=M.User(email=claims['email'].upper(),role='admin',auth_provider='local',password_hash=password)
        db.add(user);db.commit();user_id=user.id;auth={'Authorization':'Bearer '+token(user)}
        db.add(M.Bookmark(user_id=user_id,item_type='jobs',item_id='saved-job'));db.commit()
    response=client.post('/api/auth/neon/exchange',json=begin(client,state))
    assert response.status_code==200 and response.json()['user']['id']==user_id and response.json()['user']['role']=='admin'
    with sessions() as db:
        user=db.get(M.User,user_id)
        assert db.query(M.User).count()==1 and db.query(M.Bookmark).one().user_id==user_id
        assert user.password_hash is None and user.email_verified is True
        assert db.query(M.ExternalIdentity).one().provider=='neon_google'


def test_neon_link_requires_no_password_for_oauth_only_accounts(flow):
    client,sessions,_,state,claims,_=flow
    with sessions() as db:
        user=M.User(email='link-me@example.com',role='user',auth_provider='google',provider_id='google:old')
        db.add(user);db.commit();user_id=user.id;auth={'Authorization':'Bearer '+token(user)}
    state['starts'].clear()
    assert client.post('/api/auth/neon/link',json={},headers={**auth,'Origin':'https://evil.example'}).status_code==403
    accepted=client.post('/api/auth/neon/link',json={},headers=auth)
    assert accepted.status_code==200 and accepted.json()['url']
    nonce=parse_qs(urlsplit(state['starts'][-1]['callbackURL']).query)['state'][0]
    # The Neon identity is linked to the same account.
    with sessions() as db:
        claims['email']='link-me@example.com'
    # Use a fresh identity email to ensure link path commits against this user.
    response=client.post('/api/auth/neon/exchange',json={'state':nonce,'verifier':'verified-once'})
    assert response.status_code==200 and response.json()['user']['id']==user_id
    with sessions() as db:
        assert db.query(M.ExternalIdentity).filter_by(user_id=user_id,provider='neon_google').count()==1


def test_neon_rejects_expired_attempt_before_calling_session_service(flow):
    client,sessions,_,state,_,_=flow
    payload=begin(client,state)
    with sessions() as db:
        db.get(M.AuthAttempt,digest(payload['state'])).expires_at=M.now()-dt.timedelta(seconds=1);db.commit()
    assert client.post('/api/auth/neon/exchange',json=payload).status_code==401
    assert state['session_reads']==0


@pytest.mark.parametrize('path',['//evil.example','/\\evil.example','/account\r\nLocation:evil','https://evil.example'])
def test_neon_redirects_stay_on_site(path): assert safe_next(path)=='/account'
