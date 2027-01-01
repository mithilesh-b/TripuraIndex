from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    LargeBinary, String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class News(Base):
 __tablename__="news_articles"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); title=Column(String,nullable=False); title_bn=Column(String); summary=Column(Text); summary_bn=Column(Text); body_excerpt=Column(Text); source_url=Column(String,nullable=False,unique=True); canonical_url=Column(String); publisher=Column(String); category=Column(String,index=True); section=Column(String,index=True); publisher_section=Column(String); is_top=Column(Boolean,default=False); district_id=Column(String,ForeignKey("districts.id"),index=True); language=Column(String,default="en"); image_url=Column(String); image_credit=Column(String); image_source=Column(String); image_alt_text=Column(String); image_status=Column(String,default="missing"); image_permission_status=Column(String,default="metadata_only_link"); translation_status=Column(String,default="pending"); translation_updated_at=Column(DateTime(timezone=True)); published_at=Column(DateTime(timezone=True)); collected_at=Column(DateTime(timezone=True),default=now); last_checked_at=Column(DateTime(timezone=True),default=now); status=Column(String,default="pending",index=True); confidence=Column(Float,default=0); source_id=Column(String,ForeignKey("sources.id")); organizations=Column(JSON,default=list); created_at=Column(DateTime(timezone=True),default=now)

class NewsDistrict(Base):
 __tablename__="news_districts"; id=Column(String,primary_key=True,default=uid); news_id=Column(String,ForeignKey("news_articles.id"),nullable=False); district_id=Column(String,ForeignKey("districts.id"),nullable=False)
 __table_args__=(UniqueConstraint("news_id","district_id"),)

class NewsImage(Base):
 """Stored publisher image bytes, kept separate from list queries."""
 __tablename__="news_images"; news_id=Column(String,ForeignKey("news_articles.id"),primary_key=True); content_type=Column(String(64),nullable=False); data=Column(LargeBinary,nullable=False); byte_size=Column(Integer,nullable=False); sha256=Column(String(64),nullable=False); width=Column(Integer); height=Column(Integer); source_url=Column(Text); fetched_at=Column(DateTime(timezone=True),default=now)

class TranslationLog(Base):
 __tablename__="translation_logs"; id=Column(String,primary_key=True,default=uid); item_type=Column(String,index=True); item_id=Column(String,index=True); lang=Column(String,default="bn"); status=Column(String); provider=Column(String); created_at=Column(DateTime(timezone=True),default=now)

class Log(Base):
 __tablename__="system_logs"; id=Column(String,primary_key=True,default=uid); kind=Column(String,index=True); message=Column(Text); meta=Column(JSON,default=dict); created_at=Column(DateTime(timezone=True),default=now)

