from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class Education(Base):
 __tablename__="education_updates"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); title=Column(String,nullable=False); title_bn=Column(String); translation_status=Column(String,default="pending"); summary=Column(Text); organization=Column(String); district_id=Column(String,ForeignKey("districts.id")); source_url=Column(String); published_at=Column(DateTime(timezone=True)); status=Column(String,default="published")

class Scheme(Base):
 __tablename__="government_schemes"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); title=Column(String,nullable=False); title_bn=Column(String); translation_status=Column(String,default="pending"); summary=Column(Text); eligibility=Column(Text); benefits=Column(Text); documents=Column(Text); district_id=Column(String,ForeignKey("districts.id")); official_url=Column(String); status=Column(String,default="published")

class TouristSpot(Base):
 __tablename__ = "tourist_spots"
 id = Column(String, primary_key=True, default=uid)
 slug = Column(String, unique=True, nullable=False)
 title = Column(String, nullable=False)
 source_url = Column(String, unique=True, nullable=False)
 status = Column(String, default="pending", index=True)

class EventItem(Base):
 __tablename__="events"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); title=Column(String,nullable=False); description=Column(Text); starts_at=Column(DateTime(timezone=True)); venue=Column(String); district_id=Column(String,ForeignKey("districts.id")); source_url=Column(String); status=Column(String,default="published")

