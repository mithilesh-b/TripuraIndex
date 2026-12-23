from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class Source(Base):
 __tablename__="sources"; id=Column(String,primary_key=True,default=uid); name=Column(String,nullable=False); url=Column(String,nullable=False); kind=Column(String,default="news"); method=Column(String,default="rss"); trust=Column(Integer,default=50); enabled=Column(Boolean,default=True); interval_minutes=Column(Integer,default=60); last_run_at=Column(DateTime(timezone=True)); last_status=Column(String); notes=Column(Text); created_at=Column(DateTime(timezone=True),default=now)

class SourceRun(Base):
 __tablename__="source_runs"; id=Column(String,primary_key=True,default=uid); source_id=Column(String,ForeignKey("sources.id")); status=Column(String); found=Column(Integer,default=0); created=Column(Integer,default=0); error=Column(Text); ran_at=Column(DateTime(timezone=True),default=now)

