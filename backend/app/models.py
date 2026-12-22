import uuid, datetime
from sqlalchemy import Column,String,Text,Integer,Float,Boolean,DateTime,Date,ForeignKey,UniqueConstraint,JSON
from sqlalchemy.orm import declarative_base, relationship
Base=declarative_base()

def uid(): return str(uuid.uuid4())
def now(): return datetime.datetime.now(datetime.timezone.utc)
class District(Base):
 __tablename__="districts"; id=Column(String,primary_key=True,default=uid); name=Column(String,unique=True,nullable=False); name_bn=Column(String); slug=Column(String,unique=True,nullable=False); headquarters=Column(String); description=Column(Text); official_website=Column(String); updated_at=Column(DateTime(timezone=True),default=now,onupdate=now); created_at=Column(DateTime(timezone=True),default=now)
class DistrictBoundary(Base):
 __tablename__="district_boundaries"; id=Column(String,primary_key=True,default=uid); district_id=Column(String,ForeignKey("districts.id"),unique=True); geojson=Column(JSON,nullable=False); source=Column(String); centroid_lat=Column(Float); centroid_lon=Column(Float); updated_at=Column(DateTime(timezone=True),default=now,onupdate=now)
class Locality(Base):
 __tablename__="localities"; id=Column(String,primary_key=True,default=uid); name=Column(String,nullable=False); district_id=Column(String,ForeignKey("districts.id")); slug=Column(String,unique=True)
class Category(Base):
 __tablename__="categories"; id=Column(String,primary_key=True,default=uid); kind=Column(String,nullable=False,index=True); name=Column(String,nullable=False); name_bn=Column(String); slug=Column(String,nullable=False)
 __table_args__=(UniqueConstraint("kind","slug"),)
class Source(Base):
 __tablename__="sources"; id=Column(String,primary_key=True,default=uid); name=Column(String,nullable=False); url=Column(String,nullable=False); kind=Column(String,default="news"); method=Column(String,default="rss"); trust=Column(Integer,default=50); enabled=Column(Boolean,default=True); interval_minutes=Column(Integer,default=60); last_run_at=Column(DateTime(timezone=True)); last_status=Column(String); notes=Column(Text); created_at=Column(DateTime(timezone=True),default=now)
class SourceRun(Base):
 __tablename__="source_runs"; id=Column(String,primary_key=True,default=uid); source_id=Column(String,ForeignKey("sources.id")); status=Column(String); found=Column(Integer,default=0); created=Column(Integer,default=0); error=Column(Text); ran_at=Column(DateTime(timezone=True),default=now)
class User(Base):
 __tablename__="users"; id=Column(String,primary_key=True,default=uid); email=Column(String,unique=True,nullable=False,index=True); name=Column(String); password_hash=Column(String,nullable=True); auth_provider=Column(String,default="local"); provider_id=Column(String,index=True); email_verified=Column(Boolean,default=False); avatar_url=Column(String); role=Column(String,default="user"); lang=Column(String,default="en"); district_id=Column(String,ForeignKey("districts.id")); created_at=Column(DateTime(timezone=True),default=now)
class PasswordResetToken(Base):
 __tablename__="password_reset_tokens"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id"),index=True); token_hash=Column(String,nullable=False,index=True); kind=Column(String,default="reset",index=True); expires_at=Column(DateTime(timezone=True)); used=Column(Boolean,default=False); created_at=Column(DateTime(timezone=True),default=now)
class ExternalIdentity(Base):
 __tablename__="external_identities"
 id=Column(String,primary_key=True,default=uid)
 user_id=Column(String,ForeignKey("users.id",ondelete="CASCADE"),nullable=False,index=True)
 provider=Column(String(32),nullable=False)
 issuer=Column(String(512),nullable=False)
 subject=Column(String(256),nullable=False)
 email=Column(String,nullable=False)
 created_at=Column(DateTime(timezone=True),default=now)
 __table_args__=(UniqueConstraint("provider","issuer","subject"),UniqueConstraint("user_id","provider","issuer"))
class AuthAttempt(Base):
 __tablename__="auth_attempts"
 state_hash=Column(String(64),primary_key=True)
 cookie_hash=Column(String(64),nullable=False)
 next_path=Column(String(1000),nullable=False,default="/account")
 link_user_id=Column(String,ForeignKey("users.id",ondelete="CASCADE"),nullable=True,index=True)
 expires_at=Column(DateTime(timezone=True),nullable=False,index=True)
 used_at=Column(DateTime(timezone=True))
class GoogleAuthAttempt(Base):
 __tablename__="google_auth_attempts"
 state_hash=Column(String(64),primary_key=True)
 cookie_hash=Column(String(64),nullable=False)
 nonce_hash=Column(String(64),nullable=False)
 verifier=Column(String(128),nullable=False)
 redirect_uri=Column(String(2000),nullable=False)
 next_path=Column(String(1000),nullable=False,default="/account")
 link_user_id=Column(String,ForeignKey("users.id",ondelete="CASCADE"),nullable=True,index=True)
 expires_at=Column(DateTime(timezone=True),nullable=False,index=True)
 used_at=Column(DateTime(timezone=True))
class News(Base):
 __tablename__="news_articles"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); title=Column(String,nullable=False); title_bn=Column(String); summary=Column(Text); summary_bn=Column(Text); body_excerpt=Column(Text); source_url=Column(String,nullable=False,unique=True); canonical_url=Column(String); publisher=Column(String); category=Column(String,index=True); district_id=Column(String,ForeignKey("districts.id"),index=True); language=Column(String,default="en"); image_url=Column(String); image_credit=Column(String); image_source=Column(String); image_alt_text=Column(String); image_status=Column(String,default="missing"); image_permission_status=Column(String,default="metadata_only_link"); translation_status=Column(String,default="pending"); translation_updated_at=Column(DateTime(timezone=True)); published_at=Column(DateTime(timezone=True)); collected_at=Column(DateTime(timezone=True),default=now); last_checked_at=Column(DateTime(timezone=True),default=now); status=Column(String,default="pending",index=True); confidence=Column(Float,default=0); source_id=Column(String,ForeignKey("sources.id")); organizations=Column(JSON,default=list); created_at=Column(DateTime(timezone=True),default=now)
class NewsDistrict(Base):
 __tablename__="news_districts"; id=Column(String,primary_key=True,default=uid); news_id=Column(String,ForeignKey("news_articles.id"),nullable=False); district_id=Column(String,ForeignKey("districts.id"),nullable=False)
 __table_args__=(UniqueConstraint("news_id","district_id"),)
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
class AiConversation(Base):
 __tablename__="ai_conversations"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); title=Column(String); lang=Column(String,default="en"); created_at=Column(DateTime(timezone=True),default=now)
class AiMessage(Base):
 __tablename__="ai_messages"; id=Column(String,primary_key=True,default=uid); conversation_id=Column(String,ForeignKey("ai_conversations.id"),index=True); role=Column(String); content=Column(Text); sources=Column(JSON,default=list); created_at=Column(DateTime(timezone=True),default=now)
class TranslationLog(Base):
 __tablename__="translation_logs"; id=Column(String,primary_key=True,default=uid); item_type=Column(String,index=True); item_id=Column(String,index=True); lang=Column(String,default="bn"); status=Column(String); provider=Column(String); created_at=Column(DateTime(timezone=True),default=now)
class Advertiser(Base):
 __tablename__="advertisers"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); business_name=Column(String,nullable=False); contact_name=Column(String); email=Column(String); phone=Column(String); website=Column(String)
class Ad(Base):
 __tablename__="advertisements"; id=Column(String,primary_key=True,default=uid); slug=Column(String,unique=True,nullable=False,index=True); advertiser_id=Column(String,ForeignKey("advertisers.id")); title=Column(String,nullable=False); title_bn=Column(String); translation_status=Column(String,default="pending"); description=Column(Text); category=Column(String,index=True); district_id=Column(String,ForeignKey("districts.id"),index=True); locality=Column(String); image_url=Column(String); offer=Column(String); terms=Column(Text); valid_from=Column(Date); valid_to=Column(Date,index=True); link_url=Column(String); phone=Column(String); plan=Column(String,default="free"); placement=Column(String,default="advertisements"); status=Column(String,default="pending",index=True); impressions=Column(Integer,default=0); clicks=Column(Integer,default=0); enquiries=Column(Integer,default=0); created_at=Column(DateTime(timezone=True),default=now)
class AdEvent(Base):
 __tablename__="advertisement_events"; id=Column(String,primary_key=True,default=uid); ad_id=Column(String,ForeignKey("advertisements.id")); kind=Column(String); created_at=Column(DateTime(timezone=True),default=now)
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
class Bookmark(Base):
 __tablename__="bookmarks"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id"),nullable=False); item_type=Column(String,nullable=False); item_id=Column(String,nullable=False); created_at=Column(DateTime(timezone=True),default=now)
 __table_args__=(UniqueConstraint("user_id","item_type","item_id"),)
class NotificationSub(Base):
 __tablename__="notification_preferences"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); topics=Column(JSON,default=list); endpoint=Column(String)
class Notification(Base):
 __tablename__="notifications"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); title=Column(String); body=Column(Text); link=Column(String); created_at=Column(DateTime(timezone=True),default=now)
class Log(Base):
 __tablename__="system_logs"; id=Column(String,primary_key=True,default=uid); kind=Column(String,index=True); message=Column(Text); meta=Column(JSON,default=dict); created_at=Column(DateTime(timezone=True),default=now)
