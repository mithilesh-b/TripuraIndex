"""Serialization and shared query helpers used by controllers and routes."""
import datetime

from sqlalchemy import func, or_

from .. import models as M
from .job_categories import job_categories, notice_type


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

def job_summary(db,j,slugs=None):
 return {**ser(j),"district_slug":slugs.get(j.district_id) if slugs is not None else dslug(db,j.district_id),"computed_status":job_status(j),"categories":job_categories(j),"notice_type":notice_type(j)}

def published_notices(db):
 # Exclude legacy document labels, procurement invitations and study material
 # before counting and paginating. Keep original records available for review.
 title=func.lower(func.trim(M.Job.title))
 return db.query(M.Job).filter(M.Job.status=="published",
  ~title.in_(["view/download","view more","download","previous recruitment advertisement","recruitment openings","defence research and development organisation"]),
  ~or_(*(title.like(prefix+"%") for prefix in ("notice inviting quotation","quotation invites for","syllabus for","hiring of maruti"))))

