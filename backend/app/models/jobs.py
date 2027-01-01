from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class JobDistrict(Base):
 __tablename__="job_districts"; id=Column(String,primary_key=True,default=uid); job_id=Column(String,ForeignKey("job_vacancies.id"),nullable=False); district_id=Column(String,ForeignKey("districts.id"),nullable=False)
 __table_args__=(UniqueConstraint("job_id","district_id"),)

class Job(Base):
 __tablename__="job_vacancies"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); title=Column(String,nullable=False); title_bn=Column(String); translation_status=Column(String,default="pending"); organization=Column(String); post_name=Column(String); advertisement_no=Column(String); vacancies=Column(Integer); job_type=Column(String,default="government",index=True); district_id=Column(String,ForeignKey("districts.id"),index=True); location=Column(String); qualification=Column(Text); age_limit=Column(String); salary=Column(String); experience=Column(String); application_start=Column(Date); deadline=Column(Date,index=True); fee=Column(String); selection_process=Column(Text); notification_url=Column(String); apply_url=Column(String); source_url=Column(String); source_id=Column(String,ForeignKey("sources.id")); status=Column(String,default="pending",index=True); confidence=Column(Float,default=0); evidence=Column(JSON,default=dict); last_verified_at=Column(DateTime(timezone=True),default=now); created_at=Column(DateTime(timezone=True),default=now); updated_at=Column(DateTime(timezone=True),default=now,onupdate=now)

class RecruitmentEvent(Base):
 __tablename__="recruitment_events"; id=Column(String,primary_key=True,default=uid); job_id=Column(String,ForeignKey("job_vacancies.id"),index=True); kind=Column(String,index=True); event_date=Column(Date,index=True); previous_date=Column(Date); title=Column(String); source_url=Column(String); created_at=Column(DateTime(timezone=True),default=now); updated_at=Column(DateTime(timezone=True),default=now,onupdate=now)
 __table_args__=(UniqueConstraint("job_id","kind","event_date"),)

class JobUpdate(Base):
 __tablename__="job_updates"; id=Column(String,primary_key=True,default=uid); job_id=Column(String,ForeignKey("job_vacancies.id"),index=True); field=Column(String); old_value=Column(String); new_value=Column(String); note=Column(Text); created_at=Column(DateTime(timezone=True),default=now)

class OfficialDocument(Base):
 __tablename__="official_documents"; id=Column(String,primary_key=True,default=uid); job_id=Column(String,ForeignKey("job_vacancies.id"),index=True); title=Column(String); url=Column(String); text_excerpt=Column(Text); page_count=Column(Integer); created_at=Column(DateTime(timezone=True),default=now)

