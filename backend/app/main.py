import os,re,datetime,json,time,collections
from pathlib import Path
from dotenv import load_dotenv

# A plain "uvicorn app.main:app --reload" must use the same database as
# start.ps1 and the ingestion CLI. An explicit database selects an isolated
# environment (including tests), so do not mix in developer credentials.
if "DATABASE_URL" not in os.environ:
 load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

from fastapi import FastAPI,Depends,HTTPException,Header,Request,Cookie,Form,BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse,RedirectResponse,StreamingResponse
from pydantic import BaseModel
from sqlalchemy import create_engine,or_,text,inspect,func,select
from sqlalchemy.orm import sessionmaker,Session
from contextlib import asynccontextmanager
from . import models as M
from .job_categories import JOB_CATEGORIES, job_categories, notice_type, is_active, category_statistics
from .auth import hash_pw,verify_pw,token,decode
from .ai import answer_from_records,classify_district,detect_language,detect_intent,provider_chat
from .collectors import collect_news_source,collect_job_source,slugify,uniq_slug,translate_pending,translation_coverage,materialize_calendar,sync_calendar_all,fetch_article_image,safe_public_url
from .ingestion.engine import IngestionService
from .ingestion.cloud import CloudIntegration
from .cache import cache
from .neon_auth import NeonGoogle, configured as neon_auth_configured, make_router as neon_auth_router
from .google_auth import DirectGoogle, mode as google_auth_mode, configured as direct_google_configured, COOKIE as GOOGLE_STATE_COOKIE, COOKIE_PATH as GOOGLE_STATE_PATH
from .ingestion.api import make_router as ingestion_router
DB_URL=os.getenv("DATABASE_URL","sqlite:///./tripura_index.db")
if DB_URL.startswith("postgres://"): DB_URL=DB_URL.replace("postgres://","postgresql://",1)
engine=create_engine(DB_URL,connect_args={"check_same_thread":False,"timeout":30} if DB_URL.startswith("sqlite") else {"connect_timeout":10,"keepalives":1,"keepalives_idle":30,"keepalives_interval":10,"keepalives_count":3},pool_pre_ping=True,pool_recycle=300,pool_timeout=15)
SessionLocal=sessionmaker(bind=engine,autoflush=False)
ingestion=IngestionService(SessionLocal)
inngest_integration=CloudIntegration(ingestion)

def ingestion_maintenance():
 d=SessionLocal()
 try:
  expired=expire_jobs_db(d)
  calendar=sync_calendar_all(d)
  return {"expired":expired,"calendar":calendar}
 finally: d.close()
def get_db():
 db=SessionLocal()
 try: yield db
 finally: db.close()
DISTRICTS=[("West Tripura","পশ্চিম ত্রিপুরা","west-tripura","Agartala","https://westtripura.nic.in"),("Sepahijala","সেপাহীজলা","sepahijala","Bishramganj","https://sepahijala.nic.in"),("Gomati","গোমতী","gomati","Udaipur","https://gomati.nic.in"),("South Tripura","দক্ষিণ ত্রিপুরা","south-tripura","Belonia","https://southtripura.nic.in"),("Khowai","খোয়াই","khowai","Khowai","https://khowai.nic.in"),("Dhalai","ধলাই","dhalai","Ambassa","https://dhalai.nic.in"),("Unakoti","ঊনকোটি","unakoti","Kailashahar","https://unakoti.nic.in"),("North Tripura","উত্তর ত্রিপুরা","north-tripura","Dharmanagar","https://northtripura.nic.in")]
NEWS_CATS=["politics","education","employment","business","economy","public-safety","sports","culture","tourism","infrastructure","health","environment","technology","local-events","public-announcements"]
AD_CATS=["Education and coaching","Local businesses","Public events","Training programmes","Services","Employment promotions","Tourism promotions","Retail shops","Hospitals and clinics","Professional services","Events and exhibitions","Community announcements","Other"]
SOURCES=[("Tripura Government Portal","https://tripura.gov.in/","news","html",90),("TPSC","https://tpsc.tripura.gov.in/","jobs","html",95),("TRBT","https://trb.tripura.gov.in/","jobs","html",95),("Tripura University","https://www.tripurauniv.ac.in/","education","html",90),("Employment Directorate Tripura","https://employment.tripura.gov.in/","jobs","html",90),("North East Now (Tripura coverage)","https://nenow.in/category/northeast/tripura/","news","html",70),("The Sentinel Assam","https://www.sentinelassam.com/","news","html",65)]
def _add_columns():
 insp=inspect(engine); wanted={"districts":["official_website VARCHAR","updated_at DATETIME"],"news_articles":["image_source VARCHAR","image_alt_text VARCHAR","image_status VARCHAR DEFAULT 'missing'","image_permission_status VARCHAR DEFAULT 'metadata_only_link'","translation_status VARCHAR DEFAULT 'pending'","translation_updated_at DATETIME"],"job_vacancies":["title_bn VARCHAR","translation_status VARCHAR DEFAULT 'pending'"],"advertisements":["title_bn VARCHAR","translation_status VARCHAR DEFAULT 'pending'"],"education_updates":["title_bn VARCHAR","translation_status VARCHAR DEFAULT 'pending'","district_id VARCHAR"],"government_schemes":["title_bn VARCHAR","translation_status VARCHAR DEFAULT 'pending'","district_id VARCHAR"],"users":["auth_provider VARCHAR DEFAULT 'local'","provider_id VARCHAR","email_verified BOOLEAN DEFAULT FALSE","avatar_url VARCHAR"],"password_reset_tokens":["kind VARCHAR DEFAULT 'reset'"]}
 with engine.begin() as c:
  for tbl,cols in wanted.items():
   if not insp.has_table(tbl): continue
   existing={x["name"] for x in insp.get_columns(tbl)}
   for col in cols:
    if col.split()[0] not in existing:
     try: c.execute(text(f"ALTER TABLE {tbl} ADD COLUMN {col}"))
     except Exception: pass
  # Restaurant module removed per product decision (v2): drop its tables/caches if present
  for t in ["businesses","menu_items","business_claims"]:
   try: c.execute(text(f"DROP TABLE IF EXISTS {t}"))
   except Exception: pass
def seed(db):
 # Clear previously scraped descriptions/photos from automated news records.
 for n in db.query(M.News).filter(M.News.source_id!=None).all():
  n.summary=None; n.summary_bn=None; n.image_url=None; n.image_source=None
  n.image_credit=None; n.image_alt_text=None; n.image_status="missing"; n.image_permission_status="not_requested"
 if not db.query(M.District).first():
  for n,bn,sl,hq,web in DISTRICTS: db.add(M.District(name=n,name_bn=bn,slug=sl,headquarters=hq,official_website=web))
 else:
  for n,bn,sl,hq,web in DISTRICTS:
   d=db.query(M.District).filter_by(slug=sl).first()
   if d and not d.official_website: d.official_website=web
 for c in NEWS_CATS:
  if not db.query(M.Category).filter_by(kind="news",slug=c).first(): db.add(M.Category(kind="news",name=c.replace("-"," ").title(),slug=c))
 for c in AD_CATS:
  s=slugify(c)
  if not db.query(M.Category).filter_by(kind="advertisement",slug=s).first(): db.add(M.Category(kind="advertisement",name=c,slug=s))
 db.query(M.Category).filter_by(kind="business").delete()
 for name,url,kind,method,trust in SOURCES:
  existing=db.query(M.Source).filter_by(url=url).first()
  if not existing: db.add(M.Source(name=name,url=url,kind=kind,method=method,trust=trust,enabled=kind!="news" or name=="Tripura Government Portal",notes="News collection is metadata only. Review source terms before enabling any publisher."))
  elif kind=="news" and name!="Tripura Government Portal": existing.enabled=False
 db.flush()
 # District boundaries from bundled GeoJSON (source documented in file properties)
 try:
  path=os.path.join(os.path.dirname(__file__),"tripura_districts.geojson")
  if os.path.exists(path):
   gj=json.load(open(path,encoding="utf-8"))
   for f in gj.get("features",[]):
    slug=f["properties"]["slug"]; d=db.query(M.District).filter_by(slug=slug).first()
    if not d: continue
    coords=[]; geom=f["geometry"]
    polys=geom["coordinates"] if geom["type"]=="Polygon" else []
    for ring in polys:
     for pt in ring: coords.append(pt)
    clat=sum(p[1] for p in coords)/len(coords) if coords else None; clon=sum(p[0] for p in coords)/len(coords) if coords else None
    ex=db.query(M.DistrictBoundary).filter_by(district_id=d.id).first()
    if not ex: db.add(M.DistrictBoundary(district_id=d.id,geojson=f,source=f["properties"].get("source"),centroid_lat=clat,centroid_lon=clon))
 except Exception as e: print("boundary seed:",e)
 email=os.getenv("ADMIN_EMAIL"); pw=os.getenv("ADMIN_PASSWORD")
 if email and pw and not db.query(M.User).filter_by(email=email).first(): db.add(M.User(email=email,name="Tripura Index Admin",password_hash=hash_pw(pw),role="admin"))
 db.commit()
@asynccontextmanager
async def lifespan(app):
 if os.getenv("ENVIRONMENT","development").lower()=="production":
  sec=os.getenv("JWT_SECRET","")
  if len(sec)<24 or "dev-change" in sec: raise RuntimeError("Refusing to start in production with a weak/default JWT_SECRET. Set a long random JWT_SECRET.")
 M.Base.metadata.create_all(engine); _add_columns(); db=SessionLocal()
 try: seed(db)
 finally: db.close()
 ingestion.seed_sources()
 sch=None
 if os.getenv("ENABLE_SCHEDULER","true").lower()=="true" and inngest_integration.client is None:
  try:
   from apscheduler.schedulers.background import BackgroundScheduler
   sch=BackgroundScheduler()
   def run_collect():
    ingestion.enqueue_due()
    ingestion.run_pending(50,4)
   sch.add_job(run_collect,"interval",minutes=1,id="collect",max_instances=1,coalesce=True,misfire_grace_time=60,next_run_time=datetime.datetime.now(datetime.timezone.utc))
   sch.add_job(ingestion_maintenance,"interval",hours=24,id="expire")
   sch.start(); app.state.scheduler=sch
  except Exception as e: print("scheduler failed",e)
 try: yield
 finally:
  if sch and sch.running: sch.shutdown(wait=False)
app=FastAPI(title="Tripura Index API",version="2.0.0",lifespan=lifespan)
app.add_middleware(CORSMiddleware,allow_origins=os.getenv("CORS_ORIGINS","http://localhost:3000").split(","),allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
# Lightweight rate limiting (per-IP, in-memory; use gateway limiter in production)
class RateLimit:
 def __init__(self,app): self.app=app; self.hits=collections.defaultdict(list)
 async def __call__(self,scope,receive,send):
  path=scope.get("path",""); is_auth=path.startswith(("/api/auth/login","/api/auth/register","/api/auth/forgot","/api/auth/google","/api/auth/neon/","/api/auth/session"))
  if scope.get("type")=="http" and (path.startswith(("/api/ask","/api/recruitment")) or is_auth):
   ip=(scope.get("client") or ("?",0))[0]; now=time.time(); lst=[t for t in self.hits[(ip,path)] if now-t<60]; lst.append(now); self.hits[(ip,path)]=lst
   if len(lst)>(10 if is_auth else 30):
    async def send413(msg,send):
     await send({"type":"http.response.start","status":429,"headers":[[b"content-type",b"application/json"]]})
     await send({"type":"http.response.body","body":b'{"detail":"Rate limit exceeded. Please wait a moment."}'})
    await send413(b"",send); return
  await self.app(scope,receive,send)
app.add_middleware(RateLimit)
def ser(o):
 if o is None: return None
 out={}
 for c in o.__table__.columns:
  v=getattr(o,c.name)
  if isinstance(v,(datetime.datetime,datetime.date)): v=v.isoformat()
  out[c.name]=v
 return out
def dslug(db,did):
 if not did: return None
 slugs=db.info.setdefault('district_slugs',{})
 if did not in slugs:
  d=db.get(M.District,did); slugs[did]=d.slug if d else None
 return slugs[did]
def district_ids_for(db,kind,item):
 """Primary district + junction districts."""
 ids=set()
 if getattr(item,"district_id",None): ids.add(item.district_id)
 model=M.NewsDistrict if kind=="news" else M.JobDistrict
 fk="news_id" if kind=="news" else "job_id"
 for r in db.query(model).filter_by(**{fk:item.id}).all(): ids.add(r.district_id)
 return ids
def in_district(db,kind,model,district_slug):
 d=db.query(M.District).filter_by(slug=district_slug).first()
 if not d: return None
 jmodel=M.NewsDistrict if kind=="news" else M.JobDistrict; fk="news_id" if kind=="news" else "job_id"
 sub=db.query(getattr(jmodel,fk)).filter_by(district_id=d.id).subquery()
 return or_(model.district_id==d.id,model.id.in_(db.query(sub)))
def job_status(j):
 today=datetime.date.today()
 if j.status=="expired" or (j.deadline and j.deadline<today): return "closed"
 if j.application_start and j.application_start>today: return "upcoming"
 if not j.deadline: return "deadline-unknown"
 if (j.deadline-today).days<=7: return "closing-soon"
 return "applications-open"
@app.get("/health",include_in_schema=False)
@app.get("/api/health")
def health(db:Session=Depends(get_db)):
 return {"ok":True,"service":"tripura-index","version":"2.0.0","time":datetime.datetime.now(datetime.timezone.utc).isoformat(),"counts":{"news":db.query(M.News).count(),"jobs":db.query(M.Job).count(),"ads":db.query(M.Ad).count(),"districts":db.query(M.District).count()}}
@app.get("/api/districts")
def districts(db:Session=Depends(get_db)):
 def counts(model,junction,foreign_key):
  links=select(model.district_id.label('district_id'),model.id.label('item_id')).where(model.status=='published',model.district_id!=None).union(select(junction.district_id,getattr(junction,foreign_key)).join(model,getattr(junction,foreign_key)==model.id).where(model.status=='published')).subquery()
  return dict(db.query(links.c.district_id,func.count()).group_by(links.c.district_id).all())
 news=counts(M.News,M.NewsDistrict,'news_id'); jobs=counts(M.Job,M.JobDistrict,'job_id')
 ads=dict(db.query(M.Ad.district_id,func.count()).filter_by(status='approved').group_by(M.Ad.district_id).all())
 return [{**ser(d),'news_count':news.get(d.id,0),'jobs_count':jobs.get(d.id,0),'ads_count':ads.get(d.id,0)} for d in db.query(M.District).all()]
@app.get("/api/districts/boundaries")
def boundaries(db:Session=Depends(get_db)):
 feats=[]
 for b in db.query(M.DistrictBoundary).all():
  d=db.get(M.District,b.district_id); f=dict(b.geojson); f.setdefault("properties",{}); f["properties"].update({"slug":d.slug if d else None,"name":d.name if d else None,"name_bn":d.name_bn if d else None,"centroid_lat":b.centroid_lat,"centroid_lon":b.centroid_lon}); feats.append(f)
 return {"type":"FeatureCollection","attribution":"Boundaries: github.com/udit-001/india-maps-data (india.geojson, Census/LGD-derived), names normalized to current 8 Tripura districts.","features":feats}
@app.get("/api/districts/{slug}/dashboard")
def district_dashboard(slug:str,category:str=None,type:str=None,date_from:str=None,date_to:str=None,db:Session=Depends(get_db)):
 d=db.query(M.District).filter_by(slug=slug).first()
 if not d: raise HTTPException(404,"District not found")
 def datefilter(q,col):
  if date_from:
   try: q=q.filter(col>=datetime.datetime.fromisoformat(date_from))
   except Exception: pass
  if date_to:
   try: q=q.filter(col<=datetime.datetime.fromisoformat(date_to))
   except Exception: pass
  return q
 nq=datefilter(db.query(M.News).filter(M.News.status=="published",in_district(db,"news",M.News,slug)),M.News.published_at)
 if category: nq=nq.filter(M.News.category==category)
 jq=db.query(M.Job).filter(M.Job.status=="published",in_district(db,"jobs",M.Job,slug))
 if type: jq=jq.filter(M.Job.job_type==type)
 news=nq.order_by(M.News.published_at.desc().nullslast()).limit(12).all()
 jobs=jq.order_by(M.Job.deadline.asc().nullslast()).limit(12).all()
 edu=db.query(M.Education).filter_by(status="published").filter(or_(M.Education.district_id==d.id,M.Education.district_id==None)).limit(8).all()
 schemes=db.query(M.Scheme).filter_by(status="published").filter(or_(M.Scheme.district_id==d.id,M.Scheme.district_id==None)).limit(8).all()
 ads=db.query(M.Ad).filter_by(status="approved",district_id=d.id).limit(6).all()
 evs=db.query(M.EventItem).filter_by(status="published",district_id=d.id).limit(6).all()
 upcoming=db.query(M.Job).filter(M.Job.status=="published",in_district(db,"jobs",M.Job,slug),M.Job.deadline>=datetime.date.today()).count()
 bnd=db.query(M.DistrictBoundary).filter_by(district_id=d.id).first()
 return {"district":ser(d),"centroid":{"lat":bnd.centroid_lat,"lon":bnd.centroid_lon} if bnd else None,"stats":{"news":db.query(M.News).filter(M.News.status=="published",in_district(db,"news",M.News,slug)).count(),"active_jobs":db.query(M.Job).filter(M.Job.status=="published",in_district(db,"jobs",M.Job,slug)).count(),"upcoming_deadlines":upcoming,"announcements":len(edu)+len(schemes),"active_promotions":len(ads)},"news":[{**ser(n),"district_slug":slug} for n in news],"jobs":[{**ser(j),"district_slug":slug,"computed_status":job_status(j)} for j in jobs],"education":[ser(e) for e in edu],"schemes":[ser(s) for s in schemes],"advertisements":[{**ser(a),"district_slug":slug} for a in ads],"events":[ser(e) for e in evs],"updated_at":datetime.datetime.now(datetime.timezone.utc).isoformat()}
@app.get("/api/map/explore")
def map_explore(db:Session=Depends(get_db)):
 layers={"districts":[],"news":[],"jobs":[],"advertisements":[],"events":[]}
 for d in db.query(M.District).all():
  b=db.query(M.DistrictBoundary).filter_by(district_id=d.id).first()
  if not b: continue
  layers["districts"].append({"slug":d.slug,"name":d.name,"name_bn":d.name_bn,"lat":b.centroid_lat,"lon":b.centroid_lon,"news":db.query(M.News).filter(M.News.status=="published",in_district(db,"news",M.News,d.slug)).count(),"jobs":db.query(M.Job).filter(M.Job.status=="published",in_district(db,"jobs",M.Job,d.slug)).count(),"ads":db.query(M.Ad).filter_by(district_id=d.id,status="approved").count()})
  for n in db.query(M.News).filter(M.News.status=="published",in_district(db,"news",M.News,d.slug)).order_by(M.News.published_at.desc().nullslast()).limit(3).all(): layers["news"].append({**ser(n),"lat":b.centroid_lat,"lon":b.centroid_lon,"district_slug":d.slug})
  for j in db.query(M.Job).filter(M.Job.status=="published",in_district(db,"jobs",M.Job,d.slug)).order_by(M.Job.deadline.asc().nullslast()).limit(3).all(): layers["jobs"].append({**ser(j),"lat":b.centroid_lat,"lon":b.centroid_lon,"district_slug":d.slug,"computed_status":job_status(j)})
  for a in db.query(M.Ad).filter_by(status="approved",district_id=d.id).limit(2).all(): layers["advertisements"].append({**ser(a),"lat":b.centroid_lat,"lon":b.centroid_lon,"district_slug":d.slug})
  for e in db.query(M.EventItem).filter_by(status="published",district_id=d.id).limit(2).all(): layers["events"].append({**ser(e),"lat":b.centroid_lat,"lon":b.centroid_lon,"district_slug":d.slug})
 layers["note"]="Markers are placed at district-boundary centroids derived from the verified GeoJSON (no invented point coordinates)."
 return layers
@app.get("/api/categories")
def categories(kind:str=None,db:Session=Depends(get_db)):
 q=db.query(M.Category)
 if kind: q=q.filter_by(kind=kind)
 return [ser(c) for c in q.all()]
@app.get("/api/news")
def news_list(q:str=None,district:str=None,category:str=None,skip:int=0,limit:int=20,db:Session=Depends(get_db)):
 query=db.query(M.News).filter(M.News.status=="published")
 if category: query=query.filter(M.News.category==category)
 if district:
  f=in_district(db,"news",M.News,district)
  if f is not None: query=query.filter(f)
 if q: query=query.filter(or_(M.News.title.ilike(f"%{q}%"),M.News.title_bn.ilike(f"%{q}%"),M.News.summary.ilike(f"%{q}%")))
 items=query.order_by(func.coalesce(M.News.published_at,M.News.created_at).desc(),M.News.created_at.desc(),M.News.id.desc()).offset(skip).limit(limit).all()
 slugs={d.id:d.slug for d in db.query(M.District).all()}
 return {"items":[{**ser(n),"district_slug":slugs.get(n.district_id)} for n in items],"total":query.count()}
@app.get("/api/news-by-slug/{slug}")
def news_one(slug:str,db:Session=Depends(get_db)):
 n=db.query(M.News).filter_by(slug=slug,status="published").first()
 if not n: raise HTTPException(404,"News not found")
 rel=db.query(M.News).filter(M.News.id!=n.id,M.News.status=="published",or_(M.News.category==n.category,M.News.district_id==n.district_id)).limit(6).all()
 return {**ser(n),"district_slug":dslug(db,n.district_id),"district_slugs":sorted({dslug(db,x) for x in district_ids_for(db,"news",n) if x}),"related":[{**ser(r),"district_slug":dslug(db,r.district_id)} for r in rel]}
def job_summary(db,j,slugs=None):
 return {**ser(j),"district_slug":slugs.get(j.district_id) if slugs is not None else dslug(db,j.district_id),"computed_status":job_status(j),"categories":job_categories(j),"notice_type":notice_type(j)}

def published_notices(db):
 # Exclude legacy document labels, procurement invitations and study material
 # before counting and paginating. Keep original records available for review.
 title=func.lower(func.trim(M.Job.title))
 return db.query(M.Job).filter(M.Job.status=="published",
  ~title.in_(["view/download","view more","download","previous recruitment advertisement","recruitment openings","defence research and development organisation"]),
  ~or_(*(title.like(prefix+"%") for prefix in ("notice inviting quotation","quotation invites for","syllabus for","hiring of maruti"))))

@app.get("/api/job-categories")
def recruitment_categories(db:Session=Depends(get_db)):
 cached=cache.get_json('job-category-counts-v2') if cache.configured else None
 if cached is not None and 'totals' in cached: return cached
 counts,totals=category_statistics(published_notices(db).all())
 counts["education"]=db.query(M.Education).filter(M.Education.status=="published").count()
 totals["education"]=counts["education"]
 result={"counts":counts,"totals":totals}
 if cache.configured: cache.set_json('job-category-counts-v2',result,ttl=60)
 return result

@app.get("/api/jobs")
def jobs(type:str=None,district:str=None,q:str=None,qualification:str=None,category:str=None,active:bool=False,closing:bool=False,skip:int=0,limit:int=20,db:Session=Depends(get_db)):
 if category and category not in JOB_CATEGORIES: raise HTTPException(400,"Unknown recruitment category")
 if skip<0 or limit<1 or limit>200: raise HTTPException(400,"Use skip >= 0 and limit between 1 and 200")
 query=published_notices(db)
 if type and type!="all": query=query.filter(M.Job.job_type==type)
 if qualification: query=query.filter(M.Job.qualification.ilike(f"%{qualification}%"))
 if district:
  f=in_district(db,"jobs",M.Job,district)
  if f is None: return {"items":[],"total":0}
  query=query.filter(f)
 if q: query=query.filter(or_(M.Job.title.ilike(f"%{q}%"),M.Job.title_bn.ilike(f"%{q}%"),M.Job.organization.ilike(f"%{q}%"),M.Job.location.ilike(f"%{q}%")))
 query=query.order_by(M.Job.created_at.desc(),M.Job.id.desc())
 if category or active or closing:
  today=datetime.date.today()
  records=[j for j in query.all() if (not category or category in job_categories(j)) and (not (active or closing) or is_active(j,today)) and (not closing or j.deadline<=today+datetime.timedelta(days=7))]
  items=records[skip:skip+limit]; total=len(records)
 else:
  total=query.count(); items=query.offset(skip).limit(limit).all()
 slugs={d.id:d.slug for d in db.query(M.District).all()}
 return {"items":[job_summary(db,j,slugs) for j in items],"total":total}
@app.get("/api/jobs-by-slug/{slug}")
def job_one(slug:str,db:Session=Depends(get_db)):
 j=db.query(M.Job).filter(M.Job.slug==slug,M.Job.status.in_(["published","expired"])).first()
 if not j: raise HTTPException(404,"Job not found")
 docs=db.query(M.OfficialDocument).filter_by(job_id=j.id).all()
 ups=db.query(M.JobUpdate).filter_by(job_id=j.id).order_by(M.JobUpdate.created_at.desc()).all()
 evs=db.query(M.RecruitmentEvent).filter_by(job_id=j.id).all()
 return {**job_summary(db,j),"district_slugs":sorted({dslug(db,x) for x in district_ids_for(db,"jobs",j) if x}),"updates":[ser(u) for u in ups],"documents":[ser(x) for x in docs],"calendar_events":[ser(e) for e in evs]}
@app.get("/api/recruitment-calendar")
def recruitment_calendar(month:str=None,from_date:str=None,to_date:str=None,type:str=None,org:str=None,district:str=None,qualification:str=None,q:str=None,db:Session=Depends(get_db)):
 # Opening/closing dates come directly from current job fields. Ingestion,
 # manual writes and maintenance materialize history; a public GET never needs
 # to resynchronize every job or perform one remote query per record.
 jobs=db.query(M.Job).filter(M.Job.status.in_(["published","expired"])).all()
 ids=[j.id for j in jobs]
 saved=collections.defaultdict(list)
 for event in db.query(M.RecruitmentEvent).filter(M.RecruitmentEvent.job_id.in_(ids)).order_by(M.RecruitmentEvent.created_at.desc()).all(): saved[event.job_id].append(event)
 slugs={d.id:d.slug for d in db.query(M.District).all()}
 linked=collections.defaultdict(set)
 if district:
  for link in db.query(M.JobDistrict).filter(M.JobDistrict.job_id.in_(ids)).all(): linked[link.job_id].add(slugs.get(link.district_id))
 events=[]; seen=set()
 def add(job,kind,dt,prev=None):
  key=(job.id,kind,str(dt))
  if key in seen or not dt: return
  seen.add(key)
  events.append({"id":f"{job.id}:{kind}:{dt}","job_id":job.id,"slug":job.slug,"kind":kind,"date":str(dt),"previous_date":str(prev) if prev else None,"title":job.title,"organization":job.organization,"job_type":job.job_type,"qualification":job.qualification,"vacancies":job.vacancies,"district_slug":slugs.get(job.district_id),"deadline":str(job.deadline) if job.deadline else None,"application_start":str(job.application_start) if job.application_start else None,"status":job_status(job),"apply_url":job.apply_url,"notification_url":job.notification_url,"verified_at":job.last_verified_at.isoformat() if job.last_verified_at else None})
 for j in jobs:
  if notice_type(j)!="recruitment": continue
  if type and type!="all" and j.job_type!=type: continue
  if org and org.lower() not in (j.organization or "").lower(): continue
  if qualification and qualification.lower() not in (j.qualification or "").lower(): continue
  if q and q.lower() not in ((j.title or "")+(j.organization or "")).lower(): continue
  if district:
   if district not in linked[j.id]|{slugs.get(j.district_id)}: continue
  for kind,day in (("opening",j.application_start),("closing",j.deadline)):
   previous=next((e.previous_date for e in saved[j.id] if e.kind==kind and e.event_date==day),None)
   add(j,kind,day,previous)
  for e in saved[j.id]:
   if e.kind in ("opening","closing"): continue
   add(j,e.kind,e.event_date,e.previous_date)
 def inrange(ev):
  d=ev["date"]
  if month and not d.startswith(month): return False
  if from_date and d<from_date: return False
  if to_date and d>to_date: return False
  return True
 events=[e for e in events if inrange(e)]; events.sort(key=lambda x:x["date"])
 return {"events":events,"total":len(events),"generated_at":datetime.datetime.now(datetime.timezone.utc).isoformat()}
@app.get("/api/advertisements")
def ads_list(category:str=None,district:str=None,placement:str=None,skip:int=0,limit:int=24,db:Session=Depends(get_db)):
 today=datetime.date.today(); query=db.query(M.Ad).filter(M.Ad.status=="approved",or_(M.Ad.valid_to==None,M.Ad.valid_to>=today))
 if category: query=query.filter(M.Ad.category.ilike(f"%{category}%"))
 if placement: query=query.filter(M.Ad.placement==placement)
 if district:
  d=db.query(M.District).filter_by(slug=district).first()
  if d: query=query.filter(M.Ad.district_id==d.id)
 return {"items":[{**ser(a),"district_slug":dslug(db,a.district_id)} for a in query.order_by(M.Ad.created_at.desc()).offset(skip).limit(limit).all()],"total":query.count()}
@app.get("/api/advertisements-by-slug/{slug}")
def ad_one(slug:str,db:Session=Depends(get_db)):
 a=db.query(M.Ad).filter_by(slug=slug,status="approved").first()
 if not a: raise HTTPException(404,"Advertisement not found")
 return {**ser(a),"district_slug":dslug(db,a.district_id)}
@app.post("/api/ads/{slug}/events")
def ad_event(slug:str,payload:dict,db:Session=Depends(get_db)):
 a=db.query(M.Ad).filter_by(slug=slug).first()
 if not a: raise HTTPException(404)
 kind=payload.get("kind","click")
 if kind=="click": a.clicks=(a.clicks or 0)+1
 elif kind=="impression": a.impressions=(a.impressions or 0)+1
 elif kind=="enquiry": a.enquiries=(a.enquiries or 0)+1
 db.add(M.AdEvent(ad_id=a.id,kind=kind)); db.commit(); return {"ok":True}
@app.get("/api/education")
def edu(district:str=None,db:Session=Depends(get_db)):
 q=db.query(M.Education).filter_by(status="published")
 if district:
  d=db.query(M.District).filter_by(slug=district).first()
  if d: q=q.filter(or_(M.Education.district_id==d.id,M.Education.district_id==None))
 return [ser(v) for v in q.all()]
@app.get("/api/schemes")
def schemes(db:Session=Depends(get_db)): return [ser(v) for v in db.query(M.Scheme).filter_by(status="published").all()]
@app.get("/api/events")
def events(db:Session=Depends(get_db)): return [ser(v) for v in db.query(M.EventItem).filter_by(status="published").all()]

@app.get("/api/tourism")
def tourism_destinations(db: Session = Depends(get_db)):
 query = db.query(M.TouristSpot).filter_by(status="published")
 return {"items": [ser(place) for place in query.order_by(M.TouristSpot.title, M.TouristSpot.id).all()]}
@app.get("/api/search")
def search(q:str="",type:str="all",district:str=None,skip:int=0,limit:int=30,db:Session=Depends(get_db)):
 if not q.strip(): return {"items":[],"total":0}
 results=[]
 def add(typ,title,slug,desc,url): results.append({"type":typ,"title":title,"slug":slug,"description":desc,"url":url})
 like=f"%{q}%"
 if type in ("all","news"):
  qq=db.query(M.News).filter(M.News.status=="published",or_(M.News.title.ilike(like),M.News.title_bn.ilike(like),M.News.summary.ilike(like)))
  for n in qq.limit(10): add("news",n.title_bn or n.title,n.slug,n.summary,f"/news/{n.slug}")
 if type in ("all","jobs"):
  for j in db.query(M.Job).filter(M.Job.status=="published",or_(M.Job.title.ilike(like),M.Job.title_bn.ilike(like),M.Job.organization.ilike(like))).limit(10): add("jobs",j.title,j.slug,f"{j.organization or ''} Deadline: {j.deadline or 'Not specified'}",f"/jobs/{j.slug}")
 if type in ("all","education"):
  for e in db.query(M.Education).filter(M.Education.status=="published",M.Education.title.ilike(like)).limit(5): add("education",e.title,e.slug,e.summary,"/education")
 if type in ("all","schemes"):
  for s in db.query(M.Scheme).filter(M.Scheme.status=="published",M.Scheme.title.ilike(like)).limit(5): add("scheme",s.title,s.slug,s.summary,"/schemes")
 if type in ("all","advertisements"):
  for a in db.query(M.Ad).filter(M.Ad.status=="approved",M.Ad.title.ilike(like)).limit(10): add("advertisement",a.title,a.slug,a.description,f"/advertisements/{a.slug}")
 if type in ("all","districts"):
  for d in db.query(M.District).filter(or_(M.District.name.ilike(like),M.District.name_bn.ilike(like))).limit(8): add("district",d.name,d.slug,d.headquarters,f"/districts/{d.slug}")
 if type in ("all","events"):
  for e in db.query(M.EventItem).filter(M.EventItem.status=="published",M.EventItem.title.ilike(like)).limit(5): add("event",e.title,e.slug,e.description,"/events")
 if not results:  # simple typo tolerance: fuzzy title match over published titles
  import difflib
  cands=[(n.title,f"/news/{n.slug}","news") for n in db.query(M.News).filter_by(status="published").limit(300).all()]+[(j.title,f"/jobs/{j.slug}","jobs") for j in db.query(M.Job).filter_by(status="published").limit(300).all()]
  for title,url,typ in cands:
   if difflib.SequenceMatcher(None,q.lower(),title.lower()).ratio()>0.55: results.append({"type":typ,"title":title,"slug":url,"description":"Fuzzy match","url":url})
 return {"items":results[skip:skip+limit],"total":len(results)}
# --- Ask Tripura Index: structured internal tools (RAG over published DB records) ---
def tool_news(db,q,dslug,week=False):
 qq=db.query(M.News).filter(M.News.status=="published")
 if dslug:
  f=in_district(db,"news",M.News,dslug)
  if f is not None: qq=qq.filter(f)
 if week: qq=qq.filter(M.News.published_at>=datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(days=7))
 if q and len(q)>3: qq=qq.filter(or_(M.News.title.ilike(f"%{q}%"),M.News.summary.ilike(f"%{q}%")))
 return qq.order_by(M.News.published_at.desc().nullslast()).limit(8).all()
def tool_jobs(db,q,dslug,qual=None):
 qq=db.query(M.Job).filter(M.Job.status=="published",or_(M.Job.deadline==None,M.Job.deadline>=datetime.date.today()))
 if dslug:
  f=in_district(db,"jobs",M.Job,dslug)
  if f is not None: qq=qq.filter(f)
 if qual: qq=qq.filter(M.Job.qualification.ilike(f"%{qual}%"))
 if q and len(q)>2:
  terms=[t for t in q.split() if len(t)>2]
  if terms: qq=qq.filter(or_(*[or_(M.Job.title.ilike(f"%{t}%"),M.Job.organization.ilike(f"%{t}%")) for t in terms]))
 return qq.order_by(M.Job.deadline.asc().nullslast()).limit(8).all()
def run_ask(payload,db):
 q=(payload.get("q") or payload.get("question") or "").strip()
 lang=payload.get("lang") or detect_language(q); dslug=classify_district(q); intent=detect_intent(q)
 week="week" in q.lower() or "this week" in q.lower()
 qual=None
 for w in ["graduate","post graduate","bachelor","master","diploma","iti","12th","madhyamik"]:
  if w in q.lower(): qual=w; break
 specific=None
 if payload.get("job_slug"): specific=db.query(M.Job).filter_by(slug=payload["job_slug"]).first()
 news=tool_news(db,"",dslug,week) if intent in ("news","mixed","district") else (tool_news(db,q.split()[0] if q else "",dslug) if intent=="jobs" else [])
 jobs=[specific] if specific else (tool_jobs(db,"",dslug,qual) if intent in ("jobs","mixed") else [])
 if intent=="jobs" and not specific and len(q)>10:
  _stop={"which","what","is","the","are","for","in","tripura","jobs","job","open","available","show","latest","government","govt","any","please","tell","me","about","this","that","কী","আছে"}
  _kws=[w for w in re.findall(r"[a-z0-9\-]+",q.lower()) if w not in _stop and len(w)>2]
  if _kws:
   alt=tool_jobs(db," ".join(_kws),dslug,qual)
   if alt: jobs=alt
 ads=db.query(M.Ad).filter_by(status="approved").limit(5).all() if intent=="ads" else []
 edu=db.query(M.Education).filter_by(status="published").limit(5).all() if intent=="education_schemes" else []
 schemes=db.query(M.Scheme).filter_by(status="published").limit(5).all() if intent=="education_schemes" else []
 sources=[]
 for n in news: sources.append({"type":"news","title":n.title,"url":f"/news/{n.slug}","meta":f"{n.publisher or ''} · {n.published_at.date() if n.published_at else ''} · {n.source_url}"})
 for j in jobs:
  if j: sources.append({"type":"job","title":j.title,"url":f"/jobs/{j.slug}","meta":f"{j.organization or ''} · deadline {j.deadline or 'Not specified in official notification'} · last verified {j.last_verified_at.date() if j.last_verified_at else ''} · {j.notification_url or j.apply_url or ''}"})
 for a in ads: sources.append({"type":"advertisement","title":a.title,"url":f"/advertisements/{a.slug}","meta":"Sponsored"})
 for e in edu: sources.append({"type":"education","title":e.title,"url":e.source_url or "/education","meta":e.organization or ""})
 for s in schemes: sources.append({"type":"scheme","title":s.title,"url":s.official_url or "/schemes","meta":"Government scheme"})
 evidence="\n".join([f"[{s['type']}] {s['title']} — {s['url']} — {s['meta']}" for s in sources])
 if specific:
  doc=db.query(M.OfficialDocument).filter_by(job_id=specific.id).first()
  excerpt=doc.text_excerpt if doc else ((specific.evidence or {}).get("text_excerpt") or "")
  evidence+=f"\nOfficial notification excerpt for {specific.title}:\n{excerpt[:6000]}"
 ai_answer=provider_chat(q,evidence,lang) if evidence.strip() else None
 answer=ai_answer or answer_from_records(q,news,jobs,ads,lang,edu,schemes)
 return {"answer":answer,"sources":sources,"district":dslug,"lang":lang,"intent":intent,"provider":bool(ai_answer)}
@app.post("/api/ask")
def ask(payload:dict,request:Request,authorization:str|None=Header(None),db:Session=Depends(get_db)):
 res=run_ask(payload,db)
 uid=None
 if authorization and authorization.startswith("Bearer "):
  pay=decode(authorization[7:])
  if pay: uid=pay["sub"]
 conv_id=payload.get("conversation_id")
 if uid:
  conv=db.get(M.AiConversation,conv_id) if conv_id else None
  if not conv:
   conv=M.AiConversation(user_id=uid,title=(payload.get("q") or "New conversation")[:80],lang=res["lang"]); db.add(conv); db.flush()
  db.add(M.AiMessage(conversation_id=conv.id,role="user",content=(payload.get("q") or "")[:2000]))
  db.add(M.AiMessage(conversation_id=conv.id,role="assistant",content=res["answer"][:8000],sources=res["sources"]))
  conv_id=conv.id
 db.add(M.Log(kind="ai_ask",message=(payload.get("q") or "")[:500],meta={"district":res["district"],"lang":res["lang"],"intent":res["intent"]})); db.commit()
 return {**res,"conversation_id":conv_id}
@app.post("/api/ask/stream")
def ask_stream(payload:dict,db:Session=Depends(get_db)):
 res=run_ask(payload,db)
 def gen():
  yield "data: "+json.dumps({"sources":res["sources"],"district":res["district"],"lang":res["lang"]},ensure_ascii=False)+"\n\n"
  for w in re.findall(r"\S+\s*",res["answer"]): yield "data: "+json.dumps({"token":w},ensure_ascii=False)+"\n\n"
  yield "data: [DONE]\n\n"
 return StreamingResponse(gen(),media_type="text/event-stream")
@app.get("/api/conversations")
def conversations(authorization:str=Header(...),db:Session=Depends(get_db)):
 pay=decode(authorization[7:]) if authorization.startswith("Bearer ") else None
 if not pay: raise HTTPException(401)
 convs=db.query(M.AiConversation).filter_by(user_id=pay["sub"]).order_by(M.AiConversation.created_at.desc()).limit(20).all()
 return [{"id":c.id,"title":c.title,"created_at":c.created_at.isoformat(),"messages":[ser(m) for m in db.query(M.AiMessage).filter_by(conversation_id=c.id).order_by(M.AiMessage.created_at).all()]} for c in convs]
class AuthIn(BaseModel): email:str; password:str; name:str|None=None
def _frontend_url(): return (os.getenv("FRONTEND_URL") or os.getenv("NEXT_PUBLIC_SITE_URL","http://localhost:3000")).rstrip("/")
def _cookie_secure(): return os.getenv("AUTH_COOKIE_SECURE","").lower()=="true" or _frontend_url().startswith("https://")
neon_google=NeonGoogle(_frontend_url,_cookie_secure)
direct_google=DirectGoogle(_frontend_url,_cookie_secure)
def _set_session(resp,user):
 resp.set_cookie("ti_session",token(user),httponly=True,samesite="lax",secure=_cookie_secure(),path="/",max_age=30*86400); return resp
def _auth_json(user):
 return JSONResponse(content={"token":token(user),"user":{"id":user.id,"email":user.email,"name":user.name,"role":user.role,"auth_provider":user.auth_provider or "local","email_verified":bool(user.email_verified),"avatar_url":user.avatar_url}})
def _send_account_email(db,to,subject,body):
 import smtplib
 from email.message import EmailMessage
 host=os.getenv("SMTP_HOST","")
 if not host: return False
 try:
  msg=EmailMessage(); msg["Subject"]=subject; msg["From"]=os.getenv("SMTP_FROM","no-reply@tripuraindex.in"); msg["To"]=to; msg.set_content(body)
  with smtplib.SMTP(host,int(os.getenv("SMTP_PORT","587")),timeout=20) as s:
   if os.getenv("SMTP_USER"): s.starttls(); s.login(os.environ["SMTP_USER"],os.environ.get("SMTP_PASSWORD",""))
   s.send_message(msg)
  return True
 except Exception as e:
  db.add(M.Log(kind="account_email_failed",message=str(e)[:300])); db.commit(); return False
def _make_token(db,user,kind,hours):
 import hashlib,secrets as _s
 raw=_s.token_urlsafe(32); db.add(M.PasswordResetToken(user_id=user.id,token_hash=hashlib.sha256(raw.encode()).hexdigest(),kind=kind,expires_at=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=hours))); db.commit(); return raw
_LOGIN_FAILS={}
@app.get("/api/auth/providers")
def auth_providers():
 selected=google_auth_mode()
 return {"email":True,"google":neon_auth_configured() if selected=='neon' else direct_google_configured(),"google_mode":selected,"neon_google_available":neon_auth_configured(),"apple":bool(os.getenv("APPLE_CLIENT_ID") or os.getenv("NEXT_PUBLIC_APPLE_CLIENT_ID"))}
@app.get("/api/auth/diagnostics")
def auth_diagnostics(db:Session=Depends(get_db)):
 if os.getenv("ENVIRONMENT","development").lower()=="production": raise HTTPException(404,"Diagnostics are disabled in production")
 from .diagnostics import build_diagnostics
 return build_diagnostics(db,app.routes)
@app.post("/api/auth/register")
def register(p:AuthIn,db:Session=Depends(get_db)):
 if len(p.password or "")<8: raise HTTPException(400,"Password must be at least 8 characters")
 if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$",p.email or ""): raise HTTPException(400,"Please enter a valid email address")
 if db.query(M.User).filter_by(email=p.email.lower()).first(): raise HTTPException(400,"Account already exists. Please login instead.")
 u=M.User(email=p.email.lower(),name=p.name,password_hash=hash_pw(p.password),auth_provider="local",email_verified=False,role="user"); db.add(u); db.commit(); db.refresh(u)
 raw=_make_token(db,u,"verify",24); _send_account_email(db,u.email,"Verify your Tripura Index email",f"Verify your email (valid 24 hours): {_frontend_url()}/verify-email?token={raw}\nIf you did not create this account, ignore this email.")
 return _set_session(_auth_json(u),u)
@app.post("/api/auth/login")
def login(p:AuthIn,db:Session=Depends(get_db)):
 from .auth import needs_rehash
 email=(p.email or "").lower(); rec=_LOGIN_FAILS.get(email)
 if rec and rec[1] and datetime.datetime.now(datetime.timezone.utc)<rec[1]: raise HTTPException(429,"Too many failed attempts. Please wait 15 minutes or use Forgot password.")
 u=db.query(M.User).filter_by(email=email).first()
 if not u or not u.password_hash or not verify_pw(p.password,u.password_hash):
  cnt=(rec[0]+1) if rec else 1; lock=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=15) if cnt>=5 else None; _LOGIN_FAILS[email]=(cnt,lock); raise HTTPException(401,"Invalid email or password")
 _LOGIN_FAILS.pop(email,None)
 if needs_rehash(u.password_hash): u.password_hash=hash_pw(p.password); db.commit()
 if os.getenv("EMAIL_VERIFICATION_REQUIRED","false").lower()=="true" and not u.email_verified: raise HTTPException(403,"Please verify your email first (check your inbox or resend from your account).")
 return _set_session(_auth_json(u),u)
@app.post("/api/auth/logout")
def logout(): r=JSONResponse(content={"ok":True}); r.delete_cookie("ti_session",path="/"); return r
def _token_expired(rec):
 exp=getattr(rec,"expires_at",None)
 if not exp: return False
 if exp.tzinfo is None: exp=exp.replace(tzinfo=datetime.timezone.utc)
 return exp<datetime.datetime.now(datetime.timezone.utc)
@app.post("/api/auth/verify-email")
def verify_email(payload:dict,db:Session=Depends(get_db)):
 import hashlib
 rec=db.query(M.PasswordResetToken).filter_by(token_hash=hashlib.sha256((payload.get("token") or "").encode()).hexdigest(),kind="verify",used=False).first()
 if not rec or _token_expired(rec): raise HTTPException(400,"This verification link is invalid or expired")
 u=db.get(M.User,rec.user_id)
 if not u: raise HTTPException(400,"Invalid verification link")
 u.email_verified=True; rec.used=True; db.commit(); return {"ok":True}
def _oauth_user(db,provider,sub,email,name,avatar=None):
 email=(email or "").lower().strip()
 u=db.query(M.User).filter(M.User.provider_id==sub).first() if sub else None
 if not u and email: u=db.query(M.User).filter_by(email=email).first()
 if not u:
  import secrets as _s
  u=M.User(email=email,name=name,password_hash=hash_pw(_s.token_urlsafe(32)),auth_provider=provider,provider_id=sub,email_verified=True,avatar_url=avatar,role="user"); db.add(u)
 else:
  if not u.provider_id: u.provider_id=sub
  u.email_verified=True
  if provider=="apple" and not u.name and name: u.name=name
  if avatar and not u.avatar_url: u.avatar_url=avatar
 db.commit(); db.refresh(u); return u
def _oauth_response(u): return _set_session(_auth_json(u),u)
@app.post("/api/auth/google")
def google_auth(payload:dict,db:Session=Depends(get_db)):
 if google_auth_mode()!='direct' or not direct_google_configured(): raise HTTPException(503,"Direct Google sign-in is not enabled")
 cred=payload.get("credential") or payload.get("id_token") or ""
 if not cred: raise HTTPException(400,"Missing Google credential")
 info=direct_google.verify(cred)
 u=direct_google.resolve_user(db,info)
 return _oauth_response(u)
_APPLE_KEYS={"at":0,"keys":{}}
@app.post("/api/auth/apple")
def apple_auth(payload:dict,db:Session=Depends(get_db)):
 import httpx
 cid=os.getenv("APPLE_CLIENT_ID") or os.getenv("NEXT_PUBLIC_APPLE_CLIENT_ID","")
 if not cid: raise HTTPException(503,"Apple sign-in is not configured on the server yet. Set APPLE_CLIENT_ID (your Apple Services ID; requires Apple Developer Program).")
 id_token=payload.get("id_token") or payload.get("credential") or ""
 if not id_token: raise HTTPException(400,"Missing Apple ID token")
 try:
  from jose import jwt as _jwt, jwk as _jwk
  import time as _t
  if _t.time()-_APPLE_KEYS["at"]>3600:
   kr=httpx.get("https://appleid.apple.com/auth/keys",timeout=20); kr.raise_for_status(); _APPLE_KEYS["keys"]={k["kid"]:k for k in kr.json().get("keys",[])}; _APPLE_KEYS["at"]=_t.time()
  kid=_jwt.get_unverified_header(id_token).get("kid"); keydata=_APPLE_KEYS["keys"].get(kid)
  if not keydata: raise HTTPException(401,"Unknown Apple signing key")
  claims=_jwt.decode(id_token,_jwk.construct(keydata),algorithms=["RS256"],audience=cid,issuer="https://appleid.apple.com")
 except HTTPException: raise
 except Exception: raise HTTPException(401,"Invalid Apple ID token")
 name=None
 un=payload.get("user") or {}
 if isinstance(un.get("name"),dict): name=" ".join([x for x in [un["name"].get("firstName"),un["name"].get("lastName")] if x]) or None
 u=_oauth_user(db,"apple",claims.get("sub"),claims.get("email"),name)
 return _oauth_response(u)
# --- Authorization-code flows (Google PKCE + Apple server flow) ---
_OAUTH_STATES={}
def _state_start(kind,next_path=""):
 import secrets as _s,hashlib as _h,base64 as _b
 state=_s.token_urlsafe(24); nonce=_s.token_urlsafe(24); verifier=_s.token_urlsafe(48)
 challenge=_b.urlsafe_b64encode(_h.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
 nxt=next_path if next_path.startswith("/") and not next_path.startswith("//") else "/account"
 _OAUTH_STATES[state]={"kind":kind,"nonce":nonce,"verifier":verifier,"next":nxt,"exp":datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=10)}
 return state,nonce,verifier,challenge
def _state_pop(state,cookie_state,kind):
 rec=_OAUTH_STATES.pop(state or "",None)
 if not rec or rec["kind"]!=kind: return None
 if rec["exp"]<datetime.datetime.now(datetime.timezone.utc): return None
 if cookie_state and cookie_state!=state: return None
 return rec
def _google_callback_url(request):
 return direct_google.callback(request)
def _google_exchange(code,verifier,redirect_uri):
 return direct_google.exchange_code(code,verifier,redirect_uri)
def _google_verify(id_token):
 return direct_google.verify(id_token)
def _apple_claims(id_token):
 import httpx,time as _t
 from jose import jwt as _jwt, jwk as _jwk
 cid=os.getenv("APPLE_CLIENT_ID") or os.getenv("NEXT_PUBLIC_APPLE_CLIENT_ID","")
 if _t.time()-_APPLE_KEYS["at"]>3600:
  kr=httpx.get("https://appleid.apple.com/auth/keys",timeout=20); kr.raise_for_status(); _APPLE_KEYS["keys"]={k["kid"]:k for k in kr.json().get("keys",[])}; _APPLE_KEYS["at"]=_t.time()
 kid=_jwt.get_unverified_header(id_token).get("kid"); keydata=_APPLE_KEYS["keys"].get(kid)
 if not keydata: raise ValueError("unknown key")
 return _jwt.decode(id_token,_jwk.construct(keydata),algorithms=["RS256"],audience=cid,issuer="https://appleid.apple.com")
def _apple_client_secret():
 from jose import jwt as _jwt
 cid=os.getenv("APPLE_CLIENT_ID") or os.getenv("NEXT_PUBLIC_APPLE_CLIENT_ID",""); team=os.getenv("APPLE_TEAM_ID",""); kid=os.getenv("APPLE_KEY_ID","")
 pem=os.getenv("APPLE_PRIVATE_KEY","").replace("\\n","\n")
 if not pem and os.getenv("APPLE_PRIVATE_KEY_PATH"): pem=open(os.environ["APPLE_PRIVATE_KEY_PATH"]).read()
 if not (cid and team and kid and pem): raise ValueError("Apple server credentials incomplete (APPLE_CLIENT_ID/APPLE_TEAM_ID/APPLE_KEY_ID/APPLE_PRIVATE_KEY)")
 now=int(datetime.datetime.now(datetime.timezone.utc).timestamp())
 return _jwt.encode({"iss":team,"iat":now,"exp":now+3600,"aud":"https://appleid.apple.com","sub":cid},pem,algorithm="ES256",headers={"kid":kid})
def _apple_exchange(code,redirect_uri):
 import httpx
 r=httpx.post("https://appleid.apple.com/auth/token",data={"client_id":os.getenv("APPLE_CLIENT_ID") or os.getenv("NEXT_PUBLIC_APPLE_CLIENT_ID",""),"client_secret":_apple_client_secret(),"code":code,"grant_type":"authorization_code","redirect_uri":redirect_uri},timeout=30); r.raise_for_status(); return r.json()
@app.get("/api/auth/google/login")
def google_login(request:Request,next:str=None,db:Session=Depends(get_db)):
 if google_auth_mode()=='neon': return neon_google.start(db,next or '/account')
 return direct_google.start(db,request,next or '/account')
@app.get('/api/auth/neon/login')
def legacy_neon_login(next:str=None,db:Session=Depends(get_db)):
 if not neon_auth_configured(): raise HTTPException(503,'Neon sign-in is not configured')
 return neon_google.start(db,next or '/account')
@app.get("/api/auth/google/callback")
def google_callback(request:Request,code:str=None,state:str=None,error:str=None,ti_google_state:str|None=Cookie(None),db:Session=Depends(get_db)):
 err_url=_frontend_url()+"/login?error=oauth_failed"
 try:
  if error or not code: raise HTTPException(401,'oauth_failed')
  u,next_path=direct_google.complete(db,state,ti_google_state,code,exchange=_google_exchange,verify=_google_verify)
  from urllib.parse import urlencode
  resp=RedirectResponse(_frontend_url()+'/auth/complete?'+urlencode({'next':next_path}),status_code=303)
  _set_session(resp,u)
 except HTTPException as exc:
  key='account_link_required' if exc.status_code==409 else 'invalid_state' if exc.detail=='invalid_state' else 'oauth_failed'
  resp=RedirectResponse(_frontend_url()+'/login?error='+key,status_code=303)
 except Exception:
  resp=RedirectResponse(err_url,status_code=303)
 resp.delete_cookie(GOOGLE_STATE_COOKIE,path=GOOGLE_STATE_PATH)
 resp.headers['Cache-Control']='no-store';resp.headers['Referrer-Policy']='no-referrer'
 return resp
@app.get("/api/auth/apple/login")
def apple_login(request:Request,next:str=None):
 cid=os.getenv("APPLE_CLIENT_ID") or os.getenv("NEXT_PUBLIC_APPLE_CLIENT_ID","")
 cb=os.getenv("APPLE_CALLBACK_URL") or str(request.base_url).rstrip("/")+"/api/auth/apple/callback"
 if not cid: return RedirectResponse(_frontend_url()+"/login?error=apple_not_configured")
 state,nonce,verifier,challenge=_state_start("apple",next or "")
 from urllib.parse import urlencode
 q=urlencode({"client_id":cid,"redirect_uri":cb,"response_type":"code id_token","response_mode":"form_post","scope":"name email","state":state,"nonce":nonce})
 resp=RedirectResponse("https://appleid.apple.com/auth/authorize?"+q); resp.set_cookie("ti_oauth_state",state,httponly=True,samesite="lax",secure=_cookie_secure(),path="/",max_age=600); return resp
@app.post("/api/auth/apple/callback")
def apple_callback(request:Request,code:str=Form(None),id_token:str=Form(None),state:str=Form(None),user:str=Form(None),ti_oauth_state:str|None=Cookie(None),db:Session=Depends(get_db)):
 err_url=_frontend_url()+"/login?error=oauth_failed"
 rec=_state_pop(state,ti_oauth_state,"apple")
 if not rec: return RedirectResponse(err_url)
 cb=os.getenv("APPLE_CALLBACK_URL") or str(request.base_url).rstrip("/")+"/api/auth/apple/callback"
 try:
  claims=None
  if code:
   tok=_apple_exchange(code,cb); claims=_apple_claims(tok["id_token"])
   from jose import jwt as _jwt
   if _jwt.get_unverified_claims(tok["id_token"]).get("nonce")!=rec["nonce"]: raise ValueError("nonce mismatch")
  elif id_token: claims=_apple_claims(id_token)
  else: raise ValueError("missing code/token")
 except Exception: return RedirectResponse(err_url)
 name=None; email=claims.get("email")
 try:
  uj=json.loads(user) if user else {}
  nm=(uj.get("name") or {}); name=" ".join([x for x in [nm.get("firstName"),nm.get("lastName")] if x]) or None; email=email or uj.get("email")
 except Exception: pass
 u=_oauth_user(db,"apple",claims.get("sub"),email,name)
 resp=RedirectResponse(_frontend_url()+"/auth/complete?next="+rec["next"]); _set_session(resp,u); resp.delete_cookie("ti_oauth_state",path="/"); return resp
@app.post("/api/auth/forgot")
def forgot_password(payload:dict,db:Session=Depends(get_db)):
 email=(payload.get("email") or "").lower().strip(); u=db.query(M.User).filter_by(email=email).first()
 if u:
  raw=_make_token(db,u,"reset",1); _send_account_email(db,u.email,"Reset your Tripura Index password",f"Reset your Tripura Index password (valid 1 hour): {_frontend_url()}/reset-password?token={raw}\nIf you did not request this, ignore this email.")
 return {"ok":True,"message":"If an account exists for this email, a reset link has been sent (when email delivery is configured)."}
@app.post("/api/auth/reset")
def reset_password(payload:dict,db:Session=Depends(get_db)):
 import hashlib
 raw=payload.get("token") or ""; pw=payload.get("password") or ""
 if len(pw)<8: raise HTTPException(400,"Password must be at least 8 characters")
 rec=db.query(M.PasswordResetToken).filter_by(token_hash=hashlib.sha256(raw.encode()).hexdigest(),kind="reset",used=False).first()
 if not rec or _token_expired(rec): raise HTTPException(400,"This reset link is invalid or expired")
 u=db.get(M.User,rec.user_id)
 if not u: raise HTTPException(400,"Invalid reset link")
 u.password_hash=hash_pw(pw)
 if u.auth_provider=="local": pass
 rec.used=True; db.commit(); return {"ok":True}
def current_user(authorization:str|None=Header(None),ti_session:str|None=Cookie(None),db:Session=Depends(get_db)):
 raw=""
 if authorization and authorization.startswith("Bearer ") and authorization[7:].strip(): raw=authorization[7:].strip()
 elif ti_session: raw=ti_session
 if not raw: raise HTTPException(401,"Login required")
 pay=decode(raw)
 if not pay: raise HTTPException(401,"Invalid token")
 u=db.get(M.User,pay["sub"])
 if not u: raise HTTPException(401,"User not found")
 return u
def _me_payload(u,db): return {"id":u.id,"email":u.email,"name":u.name,"role":u.role,"lang":u.lang,"auth_provider":u.auth_provider or "local","email_verified":bool(u.email_verified),"avatar_url":u.avatar_url,"district_slug":dslug(db,u.district_id),"google_linked":db.query(M.ExternalIdentity).filter_by(user_id=u.id,provider='google' if google_auth_mode()=='direct' else 'neon_google').first() is not None}
@app.post('/api/auth/session')
def auth_session(u=Depends(current_user)):
 response=_oauth_response(u);response.headers['Cache-Control']='no-store';return response
@app.post('/api/auth/google/link')
def google_link(payload:dict,request:Request,u=Depends(current_user),db:Session=Depends(get_db)):
 if google_auth_mode()!='direct': raise HTTPException(409,'Direct Google sign-in is not selected')
 if request.headers.get('origin') and request.headers['origin']!=_frontend_url(): raise HTTPException(403,'Unexpected sign-in origin')
 if u.auth_provider=='local' and not verify_pw(payload.get('password') or '',u.password_hash): raise HTTPException(401,'Enter your current password to link Google')
 redirect=direct_google.start(db,request,'/account',u)
 response=JSONResponse({'url':redirect.headers['location']});response.headers.append('set-cookie',redirect.headers['set-cookie']);response.headers['Cache-Control']='no-store';return response
@app.get("/api/me")
def me(u=Depends(current_user),db:Session=Depends(get_db)):
 return {"user":_me_payload(u,db),"bookmarks":[ser(b) for b in db.query(M.Bookmark).filter_by(user_id=u.id).all()]}
@app.patch("/api/me")
def patch_me(payload:dict,u=Depends(current_user),db:Session=Depends(get_db)):
 if "name" in payload and payload["name"]: u.name=str(payload["name"])[:120]
 if payload.get("lang") in ("en","bn"): u.lang=payload["lang"]
 if "avatar_url" in payload: u.avatar_url=(str(payload["avatar_url"])[:500] if payload["avatar_url"] else None)
 if "district_slug" in payload:
  d=db.query(M.District).filter_by(slug=payload["district_slug"]).first() if payload["district_slug"] else None; u.district_id=d.id if d else None
 db.commit(); db.refresh(u); return {"user":_me_payload(u,db)}
@app.post("/api/auth/resend-verification")
def resend_verification(u=Depends(current_user),db:Session=Depends(get_db)):
 if u.email_verified: return {"ok":True,"already_verified":True}
 raw=_make_token(db,u,"verify",24); _send_account_email(db,u.email,"Verify your Tripura Index email",f"Verify your email (valid 24 hours): {_frontend_url()}/verify-email?token={raw}")
 return {"ok":True}
@app.post("/api/auth/change-password")
def change_password(payload:dict,u=Depends(current_user),db:Session=Depends(get_db)):
 if not u.password_hash: raise HTTPException(400,"This account uses social sign-in and has no password. Link a password via Forgot password after setting one with a provider that allows it.")
 if not verify_pw(payload.get("current_password") or "",u.password_hash): raise HTTPException(401,"Current password is incorrect")
 if len(payload.get("new_password") or "")<8: raise HTTPException(400,"Password must be at least 8 characters")
 u.password_hash=hash_pw(payload["new_password"]); db.commit(); return {"ok":True}
@app.delete("/api/auth/account")
def delete_account(payload:dict=None,u=Depends(current_user),db:Session=Depends(get_db)):
 payload=payload or {}
 if u.password_hash and u.auth_provider=="local" and not verify_pw(payload.get("password") or "",u.password_hash): raise HTTPException(401,"Enter your current password to delete your account")
 db.query(M.Bookmark).filter_by(user_id=u.id).delete(); db.query(M.PasswordResetToken).filter_by(user_id=u.id).delete()
 db.query(M.AiMessage).filter(M.AiMessage.conversation_id.in_(db.query(M.AiConversation.id).filter_by(user_id=u.id))).delete(synchronize_session=False)
 db.query(M.AiConversation).filter_by(user_id=u.id).delete(); db.query(M.Notification).filter_by(user_id=u.id).delete(); db.query(M.NotificationSub).filter_by(user_id=u.id).delete()
 db.query(M.ExternalIdentity).filter_by(user_id=u.id).delete(); db.query(M.AuthAttempt).filter_by(link_user_id=u.id).delete()
 db.query(M.GoogleAuthAttempt).filter_by(link_user_id=u.id).delete()
 db.delete(u); db.commit()
 r=JSONResponse(content={"ok":True}); r.delete_cookie("ti_session",path="/"); return r
@app.post("/api/bookmarks")
def bookmark(p:dict,u=Depends(current_user),db:Session=Depends(get_db)):
 ex=db.query(M.Bookmark).filter_by(user_id=u.id,item_type=p.get("item_type"),item_id=p.get("item_id")).first()
 if ex: db.delete(ex); db.commit(); return {"saved":False}
 db.add(M.Bookmark(user_id=u.id,item_type=p.get("item_type"),item_id=p.get("item_id"))); db.commit(); return {"saved":True}
@app.post("/api/advertise/submit")
def ad_submit(p:dict,u=Depends(current_user),db:Session=Depends(get_db)):
 if not p.get("title"): raise HTTPException(400,"Title required")
 adv=db.query(M.Advertiser).filter_by(user_id=u.id).first()
 if not adv: adv=M.Advertiser(user_id=u.id,business_name=p.get("business_name") or u.name or "Advertiser",email=u.email,phone=p.get("phone")); db.add(adv); db.commit(); db.refresh(adv)
 d=db.query(M.District).filter_by(slug=p.get("district_slug")).first() if p.get("district_slug") else None
 def pd(v):
  try: return datetime.date.fromisoformat(v) if v else None
  except Exception: return None
 a=M.Ad(slug=uniq_slug(db,M.Ad,slugify(p["title"])),advertiser_id=adv.id,title=p["title"],description=p.get("description"),category=p.get("category"),district_id=d.id if d else None,locality=p.get("locality"),image_url=p.get("image_url"),offer=p.get("offer"),terms=p.get("terms"),valid_from=pd(p.get("valid_from")),valid_to=pd(p.get("valid_to")),link_url=p.get("link_url"),phone=p.get("phone") or p.get("contact_phone"),plan=p.get("plan") or "free",placement=p.get("placement") or "advertisements",status="pending")
 db.add(a); db.commit(); db.refresh(a); return ser(a)
@app.post("/api/ads/enquire/{slug}")
def enquire(slug:str,db:Session=Depends(get_db)):
 a=db.query(M.Ad).filter_by(slug=slug).first()
 if not a: raise HTTPException(404)
 a.enquiries=(a.enquiries or 0)+1; db.add(M.AdEvent(ad_id=a.id,kind="enquiry")); db.commit(); return {"ok":True}
@app.post("/api/notifications/subscribe")
def notif(p:dict,u=Depends(current_user),db:Session=Depends(get_db)):
 n=db.query(M.NotificationSub).filter_by(user_id=u.id).first()
 if not n: n=M.NotificationSub(user_id=u.id,topics=p.get("topics") or [],endpoint=p.get("endpoint")); db.add(n)
 else: n.topics=p.get("topics") or []; n.endpoint=p.get("endpoint")
 db.commit(); return {"ok":True,"topics":n.topics}
@app.get("/api/notifications")
def notifs(u=Depends(current_user),db:Session=Depends(get_db)): return [ser(n) for n in db.query(M.Notification).filter_by(user_id=u.id).order_by(M.Notification.created_at.desc()).all()]
def admin_user(u=Depends(current_user)):
 if u.role!="admin": raise HTTPException(403,"Admin only")
 return u
@app.get("/api/admin/overview")
def overview(u=Depends(admin_user),db:Session=Depends(get_db)):
 return {"news":db.query(M.News).count(),"pending_news":db.query(M.News).filter_by(status="pending").count(),"jobs":db.query(M.Job).count(),"pending_jobs":db.query(M.Job).filter_by(status="pending").count(),"ads_pending":db.query(M.Ad).filter_by(status="pending").count(),"ads_active":db.query(M.Ad).filter_by(status="approved").count(),"calendar_events":db.query(M.RecruitmentEvent).count(),"translation_coverage":translation_coverage(db),"sources":[ser(s) for s in db.query(M.Source).all()],"logs":[ser(l) for l in db.query(M.Log).order_by(M.Log.created_at.desc()).limit(20)]}
@app.get("/api/admin/sources")
def src_list(u=Depends(admin_user),db:Session=Depends(get_db)): return [ser(s) for s in db.query(M.Source).all()]
@app.post("/api/admin/sources")
def src_add(p:dict,u=Depends(admin_user),db:Session=Depends(get_db)):
 if not safe_public_url(p.get("url","")): raise HTTPException(400,"URL must be a public http(s) source (SSRF guard)")
 s=M.Source(name=p.get("name"),url=p.get("url"),kind=p.get("kind","news"),method=p.get("method","rss"),trust=int(p.get("trust",50)),enabled=bool(p.get("enabled",True))); db.add(s); db.commit(); db.refresh(s); return ser(s)
@app.post("/api/admin/sources/{sid}/toggle")
def src_toggle(sid:str,u=Depends(admin_user),db:Session=Depends(get_db)):
 s=db.get(M.Source,sid)
 if not s: raise HTTPException(404)
 s.enabled=not s.enabled; db.commit(); return ser(s)
def dispatch_ingestion(background_tasks):
 if inngest_integration.client is not None:
  try: return inngest_integration.publish_pending()
  except Exception: return {"mode":"outbox_pending","published":0}
 if os.getenv("INGESTION_LOCAL_WORKER","false").lower()=="true":
  background_tasks.add_task(ingestion.run_pending,100,2)
  return {"mode":"local_background"}
 return {"mode":"local_scheduler" if os.getenv("ENABLE_SCHEDULER","true").lower()=="true" else "waiting_for_configuration"}

@app.post("/api/admin/collect/{sid}",status_code=202)
def collect_one(sid:str,background_tasks:BackgroundTasks,u=Depends(admin_user),db:Session=Depends(get_db)):
 s=db.get(M.Source,sid)
 if not s: raise HTTPException(404)
 try: ingestion.register_source(sid)
 except ValueError as exc: raise HTTPException(409,str(exc))
 ids=ingestion.enqueue_due(source_ids=[sid],force=True)
 return {"queued":len(ids),"task_ids":ids,**dispatch_ingestion(background_tasks)}
@app.post("/api/admin/collect-all",status_code=202)
def collect_all(background_tasks:BackgroundTasks,u=Depends(admin_user),db:Session=Depends(get_db)):
 ids=ingestion.enqueue_due(force=True)
 return {"queued":len(ids),"task_ids":ids,**dispatch_ingestion(background_tasks)}
@app.post("/api/admin/translate-pending")
def translate_ep(u=Depends(admin_user),db:Session=Depends(get_db)): return translate_pending(db,int(50))
@app.get("/api/admin/translation-coverage")
def trans_cov(u=Depends(admin_user),db:Session=Depends(get_db)): return translation_coverage(db)
@app.post("/api/admin/sync-calendar")
def sync_cal(u=Depends(admin_user),db:Session=Depends(get_db)): return sync_calendar_all(db)
@app.post("/api/admin/backfill-images")
def backfill_images(limit:int=20,u=Depends(admin_user),db:Session=Depends(get_db)):
 raise HTTPException(403,"Automatic publisher image reuse is disabled. Upload only images with documented permission.")
@app.get("/api/admin/moderation")
def moderation(u=Depends(admin_user),db:Session=Depends(get_db)):
 return {"news":[ser(n) for n in db.query(M.News).filter(M.News.status=="pending").limit(50).all()],"jobs":[ser(j) for j in db.query(M.Job).filter(M.Job.status=="pending").limit(50).all()],"ads":[ser(a) for a in db.query(M.Ad).filter(M.Ad.status=="pending").all()]}
@app.post("/api/admin/moderate")
def moderate(p:dict,u=Depends(admin_user),db:Session=Depends(get_db)):
 kind=p.get("kind"); slug=p.get("slug"); action=p.get("action")
 model={"news":M.News,"jobs":M.Job,"ads":M.Ad}.get(kind)
 if not model: raise HTTPException(400)
 obj=db.query(model).filter_by(slug=slug).first()
 if not obj: raise HTTPException(404)
 if kind=="ads": obj.status="approved" if action=="approve" else "rejected"
 else: obj.status="published" if action=="approve" else ("rejected" if action=="reject" else obj.status)
 db.commit(); return ser(obj)
@app.post("/api/admin/manual")
def manual(p:dict,u=Depends(admin_user),db:Session=Depends(get_db)):
 kind=p.get("kind")
 if kind=="news":
  n=M.News(slug=uniq_slug(db,M.News,slugify(p.get("title","news"))),title=p.get("title"),title_bn=p.get("title_bn"),summary=p.get("summary"),summary_bn=p.get("summary_bn"),source_url=p.get("source_url"),publisher=p.get("publisher"),category=p.get("category"),district_id=(db.query(M.District).filter_by(slug=p.get("district_slug")).first().id if p.get("district_slug") and db.query(M.District).filter_by(slug=p.get("district_slug")).first() else None),status=p.get("status","pending"),confidence=float(p.get("confidence",0.9))); db.add(n); db.commit(); return ser(n)
 if kind=="job":
  category=p.get("job_category")
  if category and category not in JOB_CATEGORIES: raise HTTPException(400,"Unknown recruitment category")
  evidence=dict(p.get("evidence") or {})
  if category: evidence["job_category"]=category
  j=M.Job(slug=uniq_slug(db,M.Job,slugify(p.get("title","job"))),title=p.get("title"),organization=p.get("organization"),job_type=p.get("job_type","government"),qualification=p.get("qualification"),vacancies=p.get("vacancies"),apply_url=p.get("apply_url"),notification_url=p.get("notification_url"),source_url=p.get("source_url"),status=p.get("status","pending"),deadline=datetime.date.fromisoformat(p["deadline"]) if p.get("deadline") else None,application_start=datetime.date.fromisoformat(p["application_start"]) if p.get("application_start") else None)
  j.evidence=evidence
  db.add(j); db.flush(); materialize_calendar(db,j); db.commit(); return ser(j)
 if kind=="education":
  e=M.Education(slug=uniq_slug(db,M.Education,slugify(p.get("title","education"))),title=p.get("title"),summary=p.get("summary"),organization=p.get("organization"),source_url=p.get("source_url"),status=p.get("status","published")); db.add(e); db.commit(); return ser(e)
 if kind=="scheme":
  s=M.Scheme(slug=uniq_slug(db,M.Scheme,slugify(p.get("title","scheme"))),title=p.get("title"),summary=p.get("summary"),eligibility=p.get("eligibility"),benefits=p.get("benefits"),documents=p.get("documents"),official_url=p.get("official_url"),status=p.get("status","published")); db.add(s); db.commit(); return ser(s)
 raise HTTPException(400,"kind news|job|education|scheme")
@app.get("/api/admin/seo-audit")
def seo_audit(u=Depends(admin_user),db:Session=Depends(get_db)):
 issues=[]
 for n in db.query(M.News).filter_by(status="published").all():
  if not n.source_id and not n.summary: issues.append({"type":"news","slug":n.slug,"issue":"Missing summary/meta description"})
 for j in db.query(M.Job).filter_by(status="published").all():
  if not j.apply_url and not j.notification_url: issues.append({"type":"job","slug":j.slug,"issue":"Missing official application link"})
  if j.deadline and j.deadline<datetime.date.today() and j.status=="published": issues.append({"type":"job","slug":j.slug,"issue":"Expired job still published"})
 report={"generated_at":datetime.datetime.now(datetime.timezone.utc).isoformat(),"issues":issues,"checked":{"news":db.query(M.News).count(),"jobs":db.query(M.Job).count()},"translation_coverage":translation_coverage(db)}
 db.add(M.Log(kind="seo_audit",message=f"{len(issues)} issues",meta={"count":len(issues)})); db.commit(); return report
@app.get("/api/sitemap-data")
def sitemap_data(db:Session=Depends(get_db)):
 cached=cache.get_json("public-sitemap-v2") if cache.configured else None
 if cached is not None: return cached
 result={
  "news":[slug for slug, in db.query(M.News.slug).filter(M.News.status=="published").order_by(M.News.slug)],
  "jobs":[slug for slug, in published_notices(db).with_entities(M.Job.slug).order_by(M.Job.slug)],
  "ads":[slug for slug, in db.query(M.Ad.slug).filter(M.Ad.status=="approved",or_(M.Ad.valid_to==None,M.Ad.valid_to>=datetime.date.today())).order_by(M.Ad.slug)],
  "districts":[slug for slug, in db.query(M.District.slug).order_by(M.District.slug)],
 }
 if cache.configured: cache.set_json("public-sitemap-v2",result,ttl=60)
 return result

@app.get("/api/news-sitemap-data")
def original_news_for_sitemap(db: Session = Depends(get_db)):
 now = datetime.datetime.now(datetime.timezone.utc)
 articles = db.query(M.News.slug,M.News.title,M.News.summary,M.News.publisher,M.News.language,M.News.source_url,M.News.published_at).filter(
  M.News.status=="published", M.News.source_id==None, func.lower(func.trim(M.News.publisher))=="tripura index",
  M.News.summary!=None, M.News.published_at>=now-datetime.timedelta(days=2), M.News.published_at<=now,
 ).order_by(M.News.published_at.desc(),M.News.slug).limit(1000).all()
 return {"items":[dict(article._mapping) for article in articles]}
def expire_jobs_db(db):
 today=datetime.date.today()
 ids=[j.id for j in db.query(M.Job).filter(M.Job.deadline<today,M.Job.status=="published").all() if notice_type(j)=="recruitment"]
 n=db.query(M.Job).filter(M.Job.id.in_(ids)).update({"status":"expired"}) if ids else 0
 db.commit(); return {"expired":n}
@app.post("/internal/expire-jobs")
def expire(db:Session=Depends(get_db)): return expire_jobs_db(db)

app.include_router(ingestion_router(ingestion,inngest_integration,admin_user))
app.include_router(neon_auth_router(neon_google,get_db,current_user,_auth_json,_set_session))
inngest_integration.configure(app,ingestion_maintenance)
