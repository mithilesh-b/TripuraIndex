from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .base import Base, uid, now

class AiConversation(Base):
 __tablename__="ai_conversations"; id=Column(String,primary_key=True,default=uid); user_id=Column(String,ForeignKey("users.id")); title=Column(String); lang=Column(String,default="en"); created_at=Column(DateTime(timezone=True),default=now)

class AiMessage(Base):
 __tablename__="ai_messages"; id=Column(String,primary_key=True,default=uid); conversation_id=Column(String,ForeignKey("ai_conversations.id"),index=True); role=Column(String); content=Column(Text); sources=Column(JSON,default=list); created_at=Column(DateTime(timezone=True),default=now)

