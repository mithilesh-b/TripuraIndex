import os,sys
os.environ["DATABASE_URL"]="sqlite:///./test_tripura.db"
os.environ["ENABLE_SCHEDULER"]="false"
sys.path.insert(0,os.path.join(os.path.dirname(__file__),".."))
from fastapi.testclient import TestClient
from app.main import app
def test_health_and_districts():
 with TestClient(app) as c:
  r=c.get("/api/health"); assert r.status_code==200 and r.json()["ok"] and "businesses" not in r.json()["counts"]
  assert c.get('/health').status_code == 200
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
  s=c.get("/api/search?q=test"); assert s.status_code==200
  # AI: English + Bengali, grounded (no invented records on empty DB)
  a=c.post("/api/ask",json={"q":"hello"}); assert a.status_code==200
  ab=c.post("/api/ask",json={"q":"পশ্চিম ত্রিপুরায় চাকরি আছে কি?"}); assert ab.json()["lang"]=="bn" and ab.json()["district"]=="west-tripura"
  assert "sources" in a.json()

def test_jobs_show_new_notices_before_older_deadlines():
 import datetime as dt
 from app.main import SessionLocal
 from app import models as M
 with TestClient(app) as client:
  with SessionLocal() as db:
   db.query(M.Job).filter(M.Job.slug.in_(['fresh-order-test','old-order-test'])).delete(synchronize_session=False)
   db.add(M.Job(slug='old-order-test',title='Ordering fixture old',status='published',deadline=dt.date(2020,1,1),created_at=dt.datetime(2020,1,1)))
   db.add(M.Job(slug='fresh-order-test',title='Ordering fixture fresh',status='published',deadline=dt.date(2030,1,1),created_at=dt.datetime.now(dt.timezone.utc)))
   db.commit()
  response=client.get('/api/jobs?q=Ordering%20fixture')
  assert [j['slug'] for j in response.json()['items']]==['fresh-order-test','old-order-test']

def test_government_notices_include_undated_jobs_and_exclude_procurement():
 from app.main import SessionLocal
 from app import models as M
 with TestClient(app) as client:
  with SessionLocal() as db:
   db.query(M.Job).filter(M.Job.organization=="Category fixture").delete(synchronize_session=False)
   for i,title in enumerate(["TPSC assistant","Notice inviting quotation by TPSC","DRDO research fellow","Syllabus for TPSC assistant"]):
    db.add(M.Job(slug=f"category-fixture-{i}",title=title,organization="Category fixture",status="published"))
   db.commit()
  for category,title in [("tripura-government","TPSC assistant"),("central-government","DRDO research fellow")]:
   params={"q":"Category fixture","category":category}
   data=client.get("/api/jobs",params=params).json()
   assert data["total"]==1
   assert data["items"][0]["title"]==title
   assert data["items"][0]["computed_status"]=="deadline-unknown"
   assert client.get("/api/jobs",params={**params,"active":1}).json()["total"]==0

def test_recent_undated_news_is_not_buried_under_every_dated_article():
 import datetime as dt
 from app.main import SessionLocal
 from app import models as M
 with TestClient(app) as client:
  with SessionLocal() as db:
   db.query(M.News).filter(M.News.slug.in_(['fresh-news-order','old-news-order'])).delete(synchronize_session=False)
   db.add(M.News(slug='old-news-order',title='News ordering old',status='published',source_url='https://example.com/old',published_at=dt.datetime(2020,1,1),created_at=dt.datetime(2020,1,1)))
   db.add(M.News(slug='fresh-news-order',title='News ordering fresh',status='published',source_url='https://example.com/fresh',published_at=None,created_at=dt.datetime.now(dt.timezone.utc)))
   db.commit()
  response=client.get('/api/news?q=News%20ordering')
  assert [n['slug'] for n in response.json()['items']]==['fresh-news-order','old-news-order']
  assert response.json()['items'][0]['published_at'] is None

def test_district_feed_batches_counts_and_deduplicates_primary_links():
 from sqlalchemy import event
 from app.main import SessionLocal,engine
 from app import models as M
 with TestClient(app) as client:
  before={d['id']:d for d in client.get('/api/districts').json()}
  fixture_id=None
  with SessionLocal() as db:
   for stale in db.query(M.News).filter_by(slug='district-count-fixture').all():
    db.query(M.NewsDistrict).filter_by(news_id=stale.id).delete()
    db.delete(stale)
   db.commit()
   districts=db.query(M.District).order_by(M.District.id).limit(2).all()
   first,second=[d.id for d in districts]
   news=M.News(slug='district-count-fixture',title='District counting fixture',source_url='https://example.com/count',status='published',district_id=first)
   db.add(news);db.flush();fixture_id=news.id
   db.add_all([M.NewsDistrict(news_id=news.id,district_id=first),M.NewsDistrict(news_id=news.id,district_id=second)])
   db.commit()
  reads=[]
  def count(_,__,statement,*args):
   if statement.lstrip().upper().startswith('SELECT'): reads.append(statement)
  event.listen(engine,'before_cursor_execute',count)
  try:
   after={d['id']:d for d in client.get('/api/districts').json()}
   assert after[first]['news_count']==before[first]['news_count']+1
   assert after[second]['news_count']==before[second]['news_count']+1
   assert len(reads)==4
  finally:
   event.remove(engine,'before_cursor_execute',count)
   with SessionLocal() as db:
    db.query(M.NewsDistrict).filter_by(news_id=fixture_id).delete()
    stale=db.get(M.News,fixture_id)
    if stale: db.delete(stale)
    db.commit()

def test_news_collector_stores_metadata_without_publisher_copy(monkeypatch):
 from sqlalchemy import create_engine
 from sqlalchemy.orm import sessionmaker
 from app import models as models
 from app import collectors
 engine=create_engine("sqlite:///:memory:")
 models.Base.metadata.create_all(engine)
 db=sessionmaker(bind=engine)()
 source=models.Source(name="Official updates",url="https://example.gov.in/news",kind="news",method="html",trust=90,enabled=True)
 db.add(source); db.commit()
 class Response:
  status_code=200
  text='<a href="/news/tripura-update">Tripura publishes a new public update</a>'
  def raise_for_status(self): pass
 monkeypatch.setattr(collectors,"robots_allowed",lambda url: True)
 monkeypatch.setattr(collectors.httpx,"get",lambda *args,**kwargs: Response())
 result=collectors.collect_news_source(db,source)
 row=db.query(models.News).one()
 assert result["created"]==1
 assert row.source_url=="https://example.gov.in/news/tripura-update"
 assert row.summary is None and row.image_url is None
 assert row.image_permission_status=="not_requested"
 assert collectors.collect_news_source(db,source)["created"]==0
 db.close(); engine.dispose()
def test_public_discovery_excludes_unpublished_records(monkeypatch):
 import datetime as dt
 from app.main import SessionLocal, cache
 from app import models as M

 monkeypatch.setattr(cache, "url", "")
 now = dt.datetime.now(dt.timezone.utc)
 with TestClient(app) as client:
  with SessionLocal() as db:
   for model in (M.News, M.Job, M.Ad):
    db.query(model).filter(model.slug.like("discovery-test-%")).delete(synchronize_session=False)
   for label, status, publisher, published_at in [
    ("original", "published", "Tripura Index", now),
    ("old", "published", "Tripura Index", now - dt.timedelta(days=3)),
    ("external", "published", "Local Publisher", now),
    ("pending", "pending", "Tripura Index", now),
   ]:
    db.add(M.News(slug=f"discovery-test-{label}", title=label, summary="Test record", status=status,
                  publisher=publisher, source_url=f"https://tripuraindex.in/news/discovery-test-{label}", published_at=published_at))
   db.add(M.Job(slug="discovery-test-pending", title="Discovery test job", status="pending", deadline=now.date()))
   db.add(M.Ad(slug="discovery-test-pending", title="Discovery test ad", status="pending"))
   db.commit()
  sitemap = client.get("/api/sitemap-data").json()
  assert "discovery-test-original" in sitemap["news"]
  for section in ("news", "jobs", "ads"):
   assert "discovery-test-pending" not in sitemap[section]
  candidates = client.get("/api/news-sitemap-data").json()["items"]
  assert [n["slug"] for n in candidates if n["slug"].startswith("discovery-test-")] == ["discovery-test-original"]
  for section in ("news", "jobs", "advertisements"):
   assert client.get(f"/api/{section}-by-slug/discovery-test-pending").status_code == 404
  events = client.get("/api/recruitment-calendar", params={"q":"Discovery test job"}).json()["events"]
  assert events == []

def test_video_features_removed():
 with TestClient(app) as c:
  for path in ("/api/videos", "/api/videos-by-id/example", "/api/videos/channel/example", "/api/youtube-channels"):
   assert c.get(path).status_code == 404
  for path in ("/api/admin/sync-youtube", "/api/admin/youtube-channels"):
   assert c.post(path, json={}).status_code == 404
  assert "videos" not in c.get("/api/health").json()["counts"]
  sitemap = c.get("/api/sitemap-data").json()
  assert {"news", "jobs", "districts", "ads"} <= sitemap.keys()
  assert {"videos", "channels"}.isdisjoint(sitemap)
  results = c.get("/api/search", params={"q": "Tripura"}).json()["items"]
  assert all(item["type"] != "video" for item in results)
  answer = c.post("/api/ask", json={"q": "Show videos"}).json()
  assert answer["intent"] != "videos"
  assert all(source["type"] != "video" for source in answer["sources"])

def test_oauth_flows_and_sessions(monkeypatch):
 import app.main as main_module
 result=c=TestClient(app)
 with c:
  prov=c.get("/api/auth/providers"); assert prov.status_code==200
  providers=prov.json(); assert providers["email"] is False and "google" in providers and "facebook" in providers and "apple" not in providers
  # Email/password and Apple authentication endpoints are removed.
  for path in ["/api/auth/register","/api/auth/login","/api/auth/forgot","/api/auth/reset","/api/auth/verify-email","/api/auth/resend-verification","/api/auth/change-password","/api/auth/apple","/api/auth/apple/login","/api/auth/apple/callback"]:
   assert c.post(path,json={"email":"x@example.com","password":"password123"}).status_code in (404,405), path
  # Google authorization-code callback (provider HTTP mocked, state/PKCE/nonce flow real)
  monkeypatch.setenv("GOOGLE_CLIENT_ID","test-client.apps.googleusercontent.com"); monkeypatch.setenv("GOOGLE_CLIENT_SECRET","test-secret")
  monkeypatch.setenv('GOOGLE_CALLBACK_URL','http://localhost:3000/api/auth/callback/google')
  monkeypatch.setattr(main_module,"_google_exchange",lambda code,verifier,redir: {"id_token":"unused.fake.token"})
  monkeypatch.setenv('GOOGLE_AUTH_MODE','direct')
  from urllib.parse import urlsplit,parse_qs
  start=c.get("/api/auth/google/login",follow_redirects=False); assert start.status_code==303
  query=parse_qs(urlsplit(start.headers['location']).query);st=query['state'][0];nonce=query['nonce'][0]
  monkeypatch.setattr(main_module,"_google_verify",lambda t: {"sub":"g123","email":"googler@test.in","name":"Google Tester","email_verified":True,"nonce":nonce})
  stranger=TestClient(app)
  try: missing_cookie=stranger.get('/api/auth/google/callback',params={'code':'fake','state':st},follow_redirects=False)
  finally: stranger.close()
  assert 'invalid_state' in missing_cookie.headers['location']
  cb=c.get("/api/auth/google/callback?code=fake&state="+st,follow_redirects=False)
  assert cb.status_code==303 and "/auth/complete" in cb.headers["location"]
  assert c.get("/api/me").json()["user"]["email"]=="googler@test.in"
  completed=c.post('/api/auth/session',json={});assert completed.status_code==200 and completed.json()['token']
  bad=c.get("/api/auth/google/callback?code=fake&state=bogusstate",follow_redirects=False); assert "invalid_state" in bad.headers["location"]
  # Facebook Login OAuth flow (Graph API mocked, state/cookie flow real)
  monkeypatch.setenv("FACEBOOK_CLIENT_ID","fb-app-id"); monkeypatch.setenv("FACEBOOK_CLIENT_SECRET","fb-secret")
  monkeypatch.setenv("FACEBOOK_CALLBACK_URL","http://localhost:8000/api/auth/facebook/callback")
  fb_start=c.get("/api/auth/facebook/login",follow_redirects=False); assert fb_start.status_code==303
  assert fb_start.headers["location"].startswith("https://www.facebook.com/")
  fb_query=parse_qs(urlsplit(fb_start.headers["location"]).query); fb_state=fb_query["state"][0]
  assert fb_query["scope"]==["email,public_profile"]
  monkeypatch.setattr(main_module.facebook_oauth,"exchange_code",lambda code,redir: {"sub":"fb123","email":"facebook@test.in","name":"Facebook Tester","picture":None})
  fb_bad=TestClient(app)
  try: fb_missing=fb_bad.get('/api/auth/facebook/callback',params={'code':'fake','state':fb_state},follow_redirects=False)
  finally: fb_bad.close()
  assert 'invalid_state' in fb_missing.headers['location']
  fb_cb=c.get("/api/auth/facebook/callback",params={'code':'fake','state':fb_state},follow_redirects=False)
  assert fb_cb.status_code==303 and "/auth/complete" in fb_cb.headers["location"]
  me=c.get("/api/me").json()["user"]
  assert me["email"]=="facebook@test.in" and me["auth_provider"]=="facebook" and me["facebook_linked"] is True
  # PATCH /api/me and delete account (no password)
  assert c.patch('/api/me',json={'name':'Renamed Tester','lang':'bn','district_slug':'gomati'}).json()['user']['district_slug']=='gomati'
  d=c.request("DELETE","/api/auth/account",json={}); assert d.status_code==200
  assert c.get("/api/me").status_code==401


def test_admin_oauth_completion_redirects_to_admin_app(monkeypatch):
 import app.main as main_module
 from urllib.parse import urlsplit,parse_qs
 monkeypatch.setenv("GOOGLE_CLIENT_ID","test-client.apps.googleusercontent.com"); monkeypatch.setenv("GOOGLE_CLIENT_SECRET","test-secret")
 monkeypatch.setenv('GOOGLE_CALLBACK_URL','http://localhost:3000/api/auth/callback/google')
 monkeypatch.setenv('GOOGLE_AUTH_MODE','direct')
 monkeypatch.setenv('FRONTEND_URL','http://localhost:3000')
 monkeypatch.setenv('ADMIN_URL','http://localhost:3020')
 monkeypatch.setattr(main_module,"_google_exchange",lambda code,verifier,redir: {"id_token":"unused.fake.token"})
 c=TestClient(app)
 with c:
  start=c.get("/api/auth/google/login",params={"next":"/admin"},follow_redirects=False); assert start.status_code==303
  query=parse_qs(urlsplit(start.headers['location']).query); st=query['state'][0]; nonce=query['nonce'][0]
  monkeypatch.setattr(main_module,"_google_verify",lambda t: {"sub":"adminflow","email":"adminflow@test.in","name":"Admin Flow","email_verified":True,"nonce":nonce})
  cb=c.get("/api/auth/google/callback",params={"code":"fake","state":st},follow_redirects=False)
  assert cb.status_code==303
  assert cb.headers['location']=='http://localhost:3020/auth/complete?next=%2Fadmin', cb.headers['location']
  assert 'ti_session=' in cb.headers.get('set-cookie','')
  session=c.post('/api/auth/session',json={}); assert session.status_code==200 and session.json()['user']['email']=='adminflow@test.in'
  # Non-admin destinations keep the public frontend completion URL.
  start2=c.get("/api/auth/google/login",params={"next":"/account"},follow_redirects=False)
  query2=parse_qs(urlsplit(start2.headers['location']).query); st2=query2['state'][0]; nonce2=query2['nonce'][0]
  monkeypatch.setattr(main_module,"_google_verify",lambda t: {"sub":"adminflow","email":"adminflow@test.in","name":"Admin Flow","email_verified":True,"nonce":nonce2})
  cb2=c.get("/api/auth/google/callback",params={"code":"fake","state":st2},follow_redirects=False)
  assert cb2.status_code==303 and cb2.headers['location']=='http://localhost:3000/auth/complete?next=%2Faccount'
  assert c.request("DELETE","/api/auth/account",json={}).status_code==200


def test_ask_conversational():
 # Seed one published vacancy so the jobs template has something to compose (removed afterwards)
 from app.main import SessionLocal
 from app import models as _M
 import datetime as _dt
 _db=SessionLocal()
 _db.query(_M.Job).filter_by(slug="test-t-tet-2026").delete()
 _db.add(_M.Job(slug="test-t-tet-2026",title="T-TET 2026 Notification",organization="TRBT",job_type="government",status="published",deadline=_dt.date.today()+_dt.timedelta(days=30),apply_url="https://example.com/apply")); _db.commit(); _db.close()
 with TestClient(app) as c:
  # Greeting gets a conversational reply, not a record dump
  g=c.post("/api/ask",json={"q":"hi"}); assert g.status_code==200
  ga=g.json()["answer"]; assert "Hello" in ga and "/news/" not in ga and "Based on verified" not in ga
  # Jobs answers are prose + bullets, no raw URL paths glued into the text (links live in source cards)
  j=c.post("/api/ask",json={"q":"Which government jobs are currently open?"}); assert j.status_code==200
  ja=j.json()["answer"]; assert "•" in ja and "Based on verified Tripura Index records:" not in ja
  assert j.json()["sources"], "source cards should accompany the answer"
  # Bengali greeting
  b=c.post("/api/ask",json={"q":"নমস্কার"}); assert b.json()["lang"]=="bn" and "সহকারী" in b.json()["answer"]
 _db=SessionLocal(); _db.query(_M.Job).filter_by(slug="test-t-tet-2026").delete(); _db.commit(); _db.close()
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
def test_homepage_sponsors_expose_business_and_paid_placement_default():
 from types import SimpleNamespace
 from app.main import SessionLocal
 from app.utils.auth import token
 from app import models as M
 import datetime as dt
 with TestClient(app) as c:
  with SessionLocal() as db:
   db.query(M.Ad).filter(M.Ad.slug.like("sponsor-test-%")).delete(synchronize_session=False)
   db.query(M.User).filter_by(email="sponsor-test@test.in").delete(synchronize_session=False)
   user=M.User(email="sponsor-test@test.in", name="Sponsor Test", auth_provider="google", email_verified=True, role="user", password_hash=None)
   db.add(user); db.commit(); uid=user.id
   adv=M.Advertiser(user_id=uid, business_name="Sponsor Test Stores", website="https://sponsor.example")
   db.add(adv); db.commit()
   today=dt.date.today()
   db.add(M.Ad(slug="sponsor-test-home", advertiser_id=adv.id, title="Sponsor Home Banner", status="approved", placement="homepage", plan="standard", valid_to=today+dt.timedelta(days=30)))
   db.add(M.Ad(slug="sponsor-test-expired", advertiser_id=adv.id, title="Expired Sponsor", status="approved", placement="homepage", plan="standard", valid_to=today-dt.timedelta(days=1)))
   db.commit()
  headers={"Authorization":"Bearer "+token(SimpleNamespace(id=uid,email="sponsor-test@test.in",role="user"))}
  try:
   feed=c.get("/api/advertisements", params={"placement":"homepage"}).json()
   item=next(x for x in feed["items"] if x["slug"]=="sponsor-test-home")
   assert item["business_name"]=="Sponsor Test Stores" and item["website"]=="https://sponsor.example"
   assert all(x["slug"]!="sponsor-test-expired" for x in feed["items"])
   detail=c.get("/api/advertisements-by-slug/sponsor-test-home").json()
   assert detail["business_name"]=="Sponsor Test Stores"
   submitted=c.post("/api/advertise/submit", headers=headers, json={"title":"Sponsor Test Paid Placement","business_name":"Sponsor Test Stores","plan":"featured","link_url":"https://sponsor.example/offer"})
   assert submitted.status_code==200 and submitted.json()["placement"]=="homepage" and submitted.json()["status"]=="pending"
   free=c.post("/api/advertise/submit", headers=headers, json={"title":"Sponsor Test Free Placement","plan":"free"})
   assert free.status_code==200 and free.json()["placement"]=="advertisements"
  finally:
   with SessionLocal() as db:
    db.query(M.Ad).filter(M.Ad.slug.like("sponsor-test-%")).delete(synchronize_session=False)
    adv=db.query(M.Advertiser).filter_by(user_id=uid).first()
    if adv: db.delete(adv)
    u=db.get(M.User,uid)
    if u: db.delete(u)
    db.commit()

def test_auth_flow():
 from types import SimpleNamespace
 from app.auth import token
 from app.main import SessionLocal
 from app import models as M
 with TestClient(app) as c:
  # Email/password auth is removed; only Google and Facebook providers are exposed.
  for path in ["/api/auth/register","/api/auth/login","/api/auth/forgot","/api/auth/reset","/api/auth/verify-email","/api/auth/change-password"]:
   assert c.post(path,json={"email":"tester@example.com","password":"secret123"}).status_code in (404,405), path
  # Unconfigured social providers fail closed with setup guidance, never fake success.
  c.cookies.clear()
  assert c.post("/api/auth/google",json={"credential":"fake"}).status_code in (401,503)
  # Admin-only endpoints reject non-admin (403) and anonymous (401)
  with SessionLocal() as db:
   user=M.User(email="role-check@test.in",name="Role Check",auth_provider="google",email_verified=True,role="user",password_hash=None)
   db.add(user);db.commit();uid=user.id
  try:
   h={"Authorization":"Bearer "+token(SimpleNamespace(id=uid,email="role-check@test.in",role="user"))}
   r=c.get("/api/admin/overview",headers=h)
   assert r.status_code==403
   c.cookies.clear()  # drop ti_session cookie -> truly anonymous
   assert c.get("/api/admin/overview").status_code==401
  finally:
   from app.main import SessionLocal as S
   with S() as db:
    u=db.get(M.User,uid)
    if u: db.delete(u); db.commit()
