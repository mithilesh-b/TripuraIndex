import datetime as dt
import time
from types import SimpleNamespace
from urllib.parse import parse_qs,urlsplit
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI,Depends,Request,HTTPException,Cookie
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app import models as M
from app.google_auth import DirectGoogle,mode,configured
from app.neon_auth import digest
from app.auth import hash_pw


@pytest.fixture
def flow(tmp_path,monkeypatch):
    monkeypatch.setenv('GOOGLE_CLIENT_ID','test.apps.googleusercontent.com')
    monkeypatch.setenv('GOOGLE_CLIENT_SECRET','test-secret')
    monkeypatch.setenv('GOOGLE_CALLBACK_URL','http://localhost:3000/api/auth/callback/google')
    engine=create_engine('sqlite:///'+str(tmp_path/'google.db'),connect_args={'check_same_thread':False})
    M.Base.metadata.create_all(engine);sessions=sessionmaker(bind=engine,autoflush=False)
    service=DirectGoogle(lambda:'http://localhost:3000',lambda:False)
    key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
    monkeypatch.setattr(service.jwks,'get_signing_key_from_jwt',lambda raw: SimpleNamespace(key=key.public_key()))
    claims={'sub':'google-subject','email':'person@example.com','email_verified':True,'name':'Google Person',
        'iat':int(time.time()),'exp':int(time.time())+300,'iss':'https://accounts.google.com','aud':'test.apps.googleusercontent.com','role':'admin'}
    control={'nonce':'','calls':0,'override':{}}
    def exchange(code,verifier,redirect_uri):
        assert code=='valid-code' and len(verifier)>=43
        assert redirect_uri=='http://localhost:3000/api/auth/callback/google'
        control['calls']+=1
        return {'id_token':jwt.encode({**claims,'nonce':control['nonce'],**control['override']},key,algorithm='RS256',headers={'kid':'google-test'})}
    monkeypatch.setattr(service,'exchange_code',exchange)
    def database():
        with sessions() as db: yield db
    app=FastAPI()
    @app.get('/start')
    def start(request:Request,next:str='/account',db=Depends(database)):
        return service.start(db,request,next)
    @app.get('/callback')
    def callback(state:str,code:str,ti_google_state:str|None=Cookie(None),db=Depends(database)):
        user,path=service.complete(db,state,ti_google_state,code)
        return {'id':user.id,'email':user.email,'role':user.role,'next':path}
    with TestClient(app) as client: yield client,sessions,service,control,claims,key
    engine.dispose()


def begin(client,control,next='/account'):
    client.cookies.clear()
    response=client.get('/start',params={'next':next},follow_redirects=False)
    assert response.status_code==303 and response.headers['cache-control']=='no-store'
    assert 'HttpOnly' in response.headers['set-cookie'] and 'SameSite=lax' in response.headers['set-cookie']
    query=parse_qs(urlsplit(response.headers['location']).query)
    assert query['scope']==['openid email profile'] and 'access_type' not in query
    assert query['code_challenge_method']==['S256']
    assert query['state'][0]!=client.cookies.get('ti_google_state')
    control['nonce']=query['nonce'][0]
    # Test fixture callback is outside the real cookie path; forward the browser
    # cookie explicitly without weakening the application's path restriction.
    cookie=client.cookies.get('ti_google_state');client.cookies.clear()
    client.cookies.set('ti_google_state',cookie,path='/')
    return query['state'][0]


def test_direct_google_creates_only_one_regular_user_and_consumes_attempt(flow):
    client,sessions,_,control,_,_=flow
    state=begin(client,control,'/jobs?category=teaching')
    response=client.get('/callback',params={'state':state,'code':'valid-code'})
    assert response.status_code==200 and response.json()['role']=='user'
    assert response.json()['next']=='/jobs?category=teaching'
    assert client.get('/callback',params={'state':state,'code':'valid-code'}).status_code==401
    second=client.get('/callback',params={'state':begin(client,control),'code':'valid-code'})
    assert second.json()['id']==response.json()['id']
    with sessions() as db:
        assert db.query(M.User).count()==1 and db.query(M.ExternalIdentity).count()==1
        assert db.query(M.ExternalIdentity).one().provider=='google'
        assert db.query(M.User).one().password_hash is None
        assert all(not row.verifier for row in db.query(M.GoogleAuthAttempt).all())


def test_direct_google_requires_initiating_browser_cookie(flow):
    client,sessions,_,control,_,_=flow
    state=begin(client,control);client.cookies.clear()
    assert client.get('/callback',params={'state':state,'code':'valid-code'}).status_code==401
    assert control['calls']==0
    with sessions() as db: assert db.query(M.GoogleAuthAttempt).one().used_at is None


@pytest.mark.parametrize('override',[{'iss':'https://wrong.example'},{'aud':'other-client'}, {'exp':1},
    {'email_verified':False},{'email_verified':'true'},{'nonce':'wrong-nonce'},{'sub':''},{'email':'not-an-email'},{'azp':'another-client'}])
def test_direct_google_rejects_invalid_identity(flow,override):
    client,sessions,_,control,_,_=flow;control['override']=override
    response=client.get('/callback',params={'state':begin(client,control),'code':'valid-code'})
    assert response.status_code==401
    with sessions() as db: assert db.query(M.User).count()==0


def test_direct_google_expired_attempt_never_exchanges_code(flow):
    client,sessions,_,control,_,_=flow
    state=begin(client,control)
    with sessions() as db:
        db.get(M.GoogleAuthAttempt,digest(state)).expires_at=M.now()-dt.timedelta(seconds=1);db.commit()
    assert client.get('/callback',params={'state':state,'code':'valid-code'}).status_code==401
    assert control['calls']==0


def test_direct_google_adopts_existing_email_account_and_clears_password(flow):
    client,sessions,service,control,claims,_=flow
    password=hash_pw('existing-password')
    with sessions() as db:
        user=M.User(email=claims['email'].upper(),auth_provider='local',role='admin',password_hash=password)
        db.add(user);db.commit();uid=user.id
        db.add(M.Bookmark(user_id=uid,item_type='jobs',item_id='saved-item'));db.commit()
    response=client.get('/callback',params={'state':begin(client,control),'code':'valid-code'})
    assert response.status_code==200 and response.json()['id']==uid and response.json()['role']=='admin'
    with sessions() as db:
        user=db.get(M.User,uid)
        assert user.password_hash is None and user.email_verified is True
        assert db.query(M.Bookmark).one().user_id==uid and db.query(M.User).count()==1
        identity=db.query(M.ExternalIdentity).one()
        assert identity.user_id==uid and identity.provider=='google' and identity.subject==claims['sub']
    # A second provider can also be linked to the same account via verified email.
    with sessions() as db:
        service.legacy_user=lambda db, subject: None
        redirect=service.start(db,SimpleNamespace(base_url='http://testserver/'),'/account',db.get(M.User,uid))
    query=parse_qs(urlsplit(redirect.headers['location']).query);control['nonce']=query['nonce'][0]
    cookie=redirect.headers['set-cookie'].split(';')[0].split('=',1)[1]
    client.cookies.set('ti_google_state',cookie,path='/')
    linked=client.get('/callback',params={'state':query['state'][0],'code':'valid-code'})
    assert linked.status_code==200 and linked.json()['id']==uid
    with sessions() as db:
        assert db.query(M.User).count()==1 and db.query(M.ExternalIdentity).count()==1


def test_direct_google_adopts_only_matching_legacy_subject(flow):
    client,sessions,_,control,claims,_=flow
    with sessions() as db:
        user=M.User(email='previous-email@example.com',auth_provider='google',provider_id=claims['sub'],role='user')
        db.add(user);db.commit();uid=user.id
    response=client.get('/callback',params={'state':begin(client,control),'code':'valid-code'})
    assert response.status_code==200 and response.json()['id']==uid
    with sessions() as db: assert db.query(M.User).count()==1


def test_direct_google_rejects_unsupported_algorithm_and_wrong_signature(flow):
    _,_,service,_,claims,_=flow
    with pytest.raises(HTTPException): service.verify(jwt.encode(claims,'a'*64,algorithm='HS256',headers={'kid':'google-test'}))
    other=rsa.generate_private_key(public_exponent=65537,key_size=2048)
    with pytest.raises(HTTPException): service.verify(jwt.encode(claims,other,algorithm='RS256',headers={'kid':'google-test'}))


def test_google_mode_never_silently_replaces_explicit_provider(monkeypatch):
    monkeypatch.setenv('NEON_AUTH_BASE_URL','https://neon.example/auth')
    monkeypatch.setenv('GOOGLE_AUTH_MODE','direct')
    assert mode()=='direct'
    monkeypatch.setenv('GOOGLE_AUTH_MODE','neon');assert mode()=='neon'
    monkeypatch.setenv('GOOGLE_AUTH_MODE','auto');assert mode()=='neon'
    monkeypatch.setenv('GOOGLE_AUTH_MODE','invalid')
    with pytest.raises(RuntimeError): mode()
