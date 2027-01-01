"""Privacy-conscious first-party web analytics events.

Only coarse, aggregated-ready attributes are stored. Raw IP addresses, user
agent strings and client visitor identifiers are never persisted: the client
sends an opaque random ID which is HMAC-hashed before storage, and geo/device
fields are resolved to small labels at ingestion time.
"""
from sqlalchemy import Column, Date, DateTime, Index, String

from .base import Base, now, uid


class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"

    id = Column(String, primary_key=True, default=uid)
    occurred_at = Column(DateTime(timezone=True), default=now, nullable=False, index=True)
    day = Column(Date, nullable=False, index=True)
    path = Column(String(300), nullable=False, index=True)
    title = Column(String(300))
    event_type = Column(String(32), default="pageview", nullable=False)
    visitor_hash = Column(String(64), nullable=False, index=True)
    session_hash = Column(String(64), nullable=False, index=True)
    referrer_host = Column(String(255), index=True)
    referrer_category = Column(String(32), nullable=False, default="direct", index=True)
    utm_source = Column(String(120))
    utm_medium = Column(String(120))
    utm_campaign = Column(String(160))
    country = Column(String(64), index=True)
    region = Column(String(120))
    city = Column(String(120))
    device = Column(String(24), nullable=False, default="unknown", index=True)
    browser = Column(String(40))
    os = Column(String(40))
    language = Column(String(24))

    __table_args__ = (
        Index("ix_analytics_events_day_path", "day", "path"),
    )
