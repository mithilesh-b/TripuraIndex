from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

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

class FacebookAuthAttempt(Base):
 __tablename__="facebook_auth_attempts"
 state_hash=Column(String(64),primary_key=True)
 cookie_hash=Column(String(64),nullable=False)
 redirect_uri=Column(String(2000),nullable=False)
 next_path=Column(String(1000),nullable=False,default="/account")
 link_user_id=Column(String,ForeignKey("users.id",ondelete="CASCADE"),nullable=True,index=True)
 expires_at=Column(DateTime(timezone=True),nullable=False,index=True)
 used_at=Column(DateTime(timezone=True))

class Bookmark(Base):
 __tablename__="bookmarks"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id"),nullable=False); item_type=Column(String,nullable=False); item_id=Column(String,nullable=False); created_at=Column(DateTime(timezone=True),default=now)
 __table_args__=(UniqueConstraint("user_id","item_type","item_id"),)

class NotificationSub(Base):
 __tablename__="notification_preferences"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); topics=Column(JSON,default=list); endpoint=Column(String)

class Notification(Base):
 __tablename__="notifications"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); title=Column(String); body=Column(Text); link=Column(String); created_at=Column(DateTime(timezone=True),default=now)

