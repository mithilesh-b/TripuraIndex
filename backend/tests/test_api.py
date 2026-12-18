import os,sys
os.environ["DATABASE_URL"]="sqlite:///./test_tripura.db"
sys.path.insert(0,os.path.join(os.path.dirname(__file__),".."))
from fastapi.testclient import TestClient
from app.main import app
def test_health_and_districts():
 with TestClient(app) as c:
  r=c.get("/api/health"); assert r.status_code==200 and r.json()["ok"] and "businesses" not in r.json()["counts"]
  d=c.get("/api/districts"); assert d.status_code==200 and len(d.json())==8
  assert set(x["slug"] for x in d.json())=={"west-tripura","sepahijala","gomati","south-tripura","khowai","dhalai","unakoti","north-tripura"}
  # Restaurant module removed
  assert c.get("/api/businesses").status_code==404
  assert c.get("/api/restaurants").status_code==404
  # Boundaries: all 8 district features
  b=c.get("/api/districts/boundaries"); assert b.status_code==200
  feats=b.json()["features"]; assert len(feats)==8, feats
  assert all(f["geometry"]["type"]=="Polygon" for f in feats)
  dash=c.get("/api/districts/west-tripura/dashboard"); assert dash.status_code==200 and "stats" in dash.json()
  cal=c.get("/api/recruitment-calendar"); assert cal.status_code==200 and "events" in cal.json()
  assert c.get("/api/news").status_code==200 and c.get("/api/jobs").status_code==200
  assert c.get("/api/videos").status_code==200
  assert c.get("/api/youtube-channels").status_code==200 and len(c.get("/api/youtube-channels").json())>=2
  s=c.get("/api/search?q=test"); assert s.status_code==200
  # AI: English + Bengali, grounded (no invented records on empty DB)
  a=c.post("/api/ask",json={"q":"hello"}); assert a.status_code==200
  ab=c.post("/api/ask",json={"q":"পশ্চিম ত্রিপুরায় চাকরি আছে কি?"}); assert ab.json()["lang"]=="bn" and ab.json()["district"]=="west-tripura"
  assert "sources" in a.json()
def test_oauth_flows_and_sessions(monkeypatch):
 import app.main as main_module
 with TestClient(app) as c:
  prov=c.get("/api/auth/providers"); assert prov.status_code==200 and prov.json()["email"] is True
  # Email verification: capture the outgoing mail body to get the raw token
  sent={}
  monkeypatch.setattr(main_module,"_send_account_email",lambda db,to,subj,body: sent.update(body=body) or True)
  r=c.post("/api/auth/register",json={"email":"verify@test.in","password":"strongpass123","name":"Verify Tester"})
  assert r.status_code==200 and "ti_session" in r.headers.get("set-cookie","")
  assert r.json()["user"]["email_verified"] is False
  import re as _re
  tok=_re.search(r"token=([A-Za-z0-9_\-]+)",sent.get("body","")).group(1)
  assert c.post("/api/auth/verify-email",json={"token":tok}).status_code==200
  me=c.get("/api/me")  # cookie-only session (TestClient persists cookies)
  assert me.status_code==200 and me.json()["user"]["email_verified"] is True
  # PATCH /api/me + change password + delete account
  assert c.patch("/api/me",json={"name":"Renamed Tester","lang":"bn","district_slug":"gomati"}).json()["user"]["district_slug"]=="gomati"
  assert c.post("/api/auth/change-password",json={"current_password":"strongpass123","new_password":"newstrongpass456"}).status_code==200
  assert c.post("/api/auth/login",json={"email":"verify@test.in","password":"newstrongpass456"}).status_code==200
  # Google authorization-code callback (isolated unit test: provider HTTP mocked, state/PKCE/nonce flow real)
  monkeypatch.setenv("GOOGLE_CLIENT_ID","test-client.apps.googleusercontent.com"); monkeypatch.setenv("GOOGLE_CLIENT_SECRET","test-secret")
  monkeypatch.setattr(main_module,"_google_exchange",lambda code,verifier,redir: {"id_token":"unused.fake.token"})
  monkeypatch.setattr(main_module,"_google_verify",lambda t: {"sub":"g123","email":"googler@test.in","name":"Google Tester","picture":None,"email_verified":"true"})
  from jose import jwt as _j
  # nonce in fake token must match stored nonce: run login start, then patch get_unverified_claims via stored nonce capture
  start=c.get("/api/auth/google/login",follow_redirects=False); assert start.status_code==307
  st=list(main_module._OAUTH_STATES.keys())[-1]; nonce=main_module._OAUTH_STATES[st]["nonce"]
  monkeypatch.setattr(_j,"get_unverified_claims",lambda t: {"nonce":nonce})
  cb=c.get("/api/auth/google/callback?code=fake&state="+st,follow_redirects=False)
  assert cb.status_code==307 and "/auth/complete" in cb.headers["location"]
  assert c.get("/api/me").json()["user"]["email"]=="googler@test.in"
  # Invalid state rejected
  bad=c.get("/api/auth/google/callback?code=fake&state=bogusstate",follow_redirects=False); assert "invalid_state" in bad.headers["location"]
  # Apple server callback (isolated unit test: exchange + JWKS verification mocked, state real)
  monkeypatch.setenv("APPLE_CLIENT_ID","in.tripuraindex.web")
  monkeypatch.setattr(main_module,"_apple_exchange",lambda code,redir: {"id_token":"unused.fake.token"})
  monkeypatch.setattr(main_module,"_apple_claims",lambda t: {"sub":"a123","email":"appleuser@privaterelay.appleid.com"})
  astart=c.get("/api/auth/apple/login",follow_redirects=False); assert astart.status_code==307
  ast=list(main_module._OAUTH_STATES.keys())[-1]
  _anonce=list(main_module._OAUTH_STATES.values())[0]["nonce"]
  monkeypatch.setattr(_j,"get_unverified_claims",lambda t: {"nonce":_anonce})
  acb=c.post("/api/auth/apple/callback",data={"code":"fake","state":ast,"user":'{"name":{"firstName":"Apple","lastName":"Tester"},"email":"appleuser@privaterelay.appleid.com"}'},follow_redirects=False)
  assert acb.status_code==307 and "/auth/complete" in acb.headers["location"]
  assert c.get("/api/me").json()["user"]["email"]=="appleuser@privaterelay.appleid.com"
  # Delete account (social user: no password required)
  d=c.request("DELETE","/api/auth/account",json={}); assert d.status_code==200
  assert c.get("/api/me").status_code==401
def test_auth_diagnostics(monkeypatch):
 with TestClient(app) as c:
  monkeypatch.delenv("GOOGLE_CLIENT_ID",raising=False); monkeypatch.delenv("NEXT_PUBLIC_GOOGLE_CLIENT_ID",raising=False)
  monkeypatch.setenv("GOOGLE_CLIENT_SECRET","should-never-appear-in-diagnostics")
  r=c.get("/api/auth/diagnostics"); assert r.status_code==200
  assert "should-never-appear-in-diagnostics" not in r.text  # never leak secrets
  checks={x["check"]:x["result"] for x in r.json()["checks"]}
  assert checks["Google Client ID"]=="Missing" and checks["Google Client Secret"]=="Configured"
  assert checks["Database connection"]=="PASS" and checks["Session creation"]=="PASS"
  assert checks["Backend authentication routes"]=="PASS"
  monkeypatch.setenv("ENVIRONMENT","production")
  assert c.get("/api/auth/diagnostics").status_code==404
def test_auth_flow():
 with TestClient(app) as c:
  c.post("/api/auth/register",json={"email":"tester@example.com","password":"secret123","name":"Tester"})
  r=c.post("/api/auth/login",json={"email":"tester@example.com","password":"secret123"})
  assert r.status_code==200 and r.json()["token"]
  # Social auth unconfigured -> 503 with setup guidance (never fake success); forgot is enumeration-safe
  assert c.post("/api/auth/google",json={"credential":"fake"}).status_code in (401,503)
  assert c.post("/api/auth/apple",json={"id_token":"fake"}).status_code in (401,503)
  fr=c.post("/api/auth/forgot",json={"email":"tester@example.com"}); assert fr.status_code==200 and fr.json()["ok"]
  assert c.post("/api/auth/forgot",json={"email":"nobody@example.com"}).status_code==200
  assert c.post("/api/auth/reset",json={"token":"bogus","password":"newpassword123"}).status_code==400
  # Admin-only endpoints reject non-admin (403) and anonymous (401)
  h={"Authorization":"Bearer "+r.json()["token"]}
  assert c.get("/api/admin/overview",headers=h).status_code==403
  c.cookies.clear()  # drop ti_session cookie -> truly anonymous
  assert c.get("/api/admin/overview").status_code==401
