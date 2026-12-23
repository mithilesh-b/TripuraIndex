from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class Advertiser(Base):
 __tablename__="advertisers"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); business_name=Column(String,nullable=False); contact_name=Column(String); email=Column(String); phone=Column(String); website=Column(String)

class Ad(Base):
 __tablename__="advertisements"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); advertiser_id=Column(String,ForeignKey("advertisers.id")); title=Column(String,nullable=False); title_bn=Column(String); translation_status=Column(String,default="pending"); description=Column(Text); category=Column(String,index=True); district_id=Column(String,ForeignKey("districts.id"),index=True); locality=Column(String); image_url=Column(String); offer=Column(String); terms=Column(Text); valid_from=Column(Date); valid_to=Column(Date,index=True); link_url=Column(String); phone=Column(String); plan=Column(String,default="free"); placement=Column(String,default="advertisements"); status=Column(String,default="pending",index=True); impressions=Column(Integer,default=0); clicks=Column(Integer,default=0); enquiries=Column(Integer,default=0); created_at=Column(DateTime(timezone=True),default=now)

class AdEvent(Base):
 __tablename__="advertisement_events"; id=Column(String,primary_key=True,default=uid); ad_id=Column(String,ForeignKey("advertisements.id")); kind=Column(String); created_at=Column(DateTime(timezone=True),default=now)

