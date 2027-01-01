from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class District(Base):
 __tablename__="districts"; id=Column(String,primary_key=True,default=uid); name=Column(String,unique=True,nullable=False); name_bn=Column(String); slug=Column(String,unique=True,nullable=False); headquarters=Column(String); description=Column(Text); official_website=Column(String); updated_at=Column(DateTime(timezone=True),default=now,onupdate=now); created_at=Column(DateTime(timezone=True),default=now)

class DistrictBoundary(Base):
 __tablename__="district_boundaries"; id=Column(String,primary_key=True,default=uid); district_id=Column(String,ForeignKey("districts.id"),unique=True); geojson=Column(JSON,nullable=False); source=Column(String); centroid_lat=Column(Float); centroid_lon=Column(Float); updated_at=Column(DateTime(timezone=True),default=now,onupdate=now)

class Locality(Base):
 __tablename__="localities"; id=Column(String,primary_key=True,default=uid); name=Column(String,nullable=False); district_id=Column(String,ForeignKey("districts.id")); slug=Column(String,unique=True)

class Category(Base):
 __tablename__="categories"; id=Column(String,primary_key=True,default=uid); kind=Column(String,nullable=False,index=True); name=Column(String,nullable=False); name_bn=Column(String); slug=Column(String,nullable=False)
 __table_args__=(UniqueConstraint("kind","slug"),)

