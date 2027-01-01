"""Reference data and idempotent startup seeding."""
import json
import os

from .. import models as M
from .collectors import slugify


DISTRICTS=[("West Tripura","পশ্চিম ত্রিপুরা","west-tripura","Agartala","https://westtripura.nic.in"),("Sepahijala","সেপাহীজলা","sepahijala","Bishramganj","https://sepahijala.nic.in"),("Gomati","গোমতী","gomati","Udaipur","https://gomati.nic.in"),("South Tripura","দক্ষিণ ত্রিপুরা","south-tripura","Belonia","https://southtripura.nic.in"),("Khowai","খোয়াই","khowai","Khowai","https://khowai.nic.in"),("Dhalai","ধলাই","dhalai","Ambassa","https://dhalai.nic.in"),("Unakoti","ঊনকোটি","unakoti","Kailashahar","https://unakoti.nic.in"),("North Tripura","উত্তর ত্রিপুরা","north-tripura","Dharmanagar","https://northtripura.nic.in")]

NEWS_CATS=["politics","education","employment","business","economy","public-safety","sports","culture","tourism","infrastructure","health","environment","technology","local-events","public-announcements"]

AD_CATS=["Education and coaching","Local businesses","Public events","Training programmes","Services","Employment promotions","Tourism promotions","Retail shops","Hospitals and clinics","Professional services","Events and exhibitions","Community announcements","Other"]

SOURCES=[("Tripura Government Portal","https://tripura.gov.in/","news","html",90),("TPSC","https://tpsc.tripura.gov.in/","jobs","html",95),("TRBT","https://trb.tripura.gov.in/","jobs","html",95),("Tripura University","https://www.tripurauniv.ac.in/","education","html",90),("Employment Directorate Tripura","https://employment.tripura.gov.in/","jobs","html",90),("North East Now (Tripura coverage)","https://nenow.in/category/northeast/tripura/","news","html",70),("The Sentinel Assam","https://www.sentinelassam.com/","news","html",65)]

def seed(db):
 # Clear legacy scraped descriptions from automated news records.
 # Publisher image metadata and validated stored images are managed by the
 # ingestion/backfill pipeline and must survive startup on every process.
 for n in db.query(M.News).filter(M.News.source_id!=None).all():
  n.summary=None; n.summary_bn=None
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
  if not existing: db.add(M.Source(name=name,url=url,kind=kind,method=method,trust=trust,enabled=kind!="news" or name=="Tripura Government Portal",notes="Public metadata, validated credited publisher images and notice links; incremental collection follows robots rules."))
  elif kind=="news" and name!="Tripura Government Portal": existing.enabled=False
 db.flush()
 # District boundaries from bundled GeoJSON (source documented in file properties)
 try:
  path=os.path.join(os.path.dirname(os.path.dirname(__file__)),"data","tripura_districts.geojson")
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
 email=os.getenv("ADMIN_EMAIL")
 if email and not db.query(M.User).filter_by(email=email).first(): db.add(M.User(email=email,name="Tripura Index Admin",password_hash=None,auth_provider="oauth",email_verified=True,role="admin"))
 db.commit()

