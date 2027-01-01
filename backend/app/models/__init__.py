"""Database models grouped by domain. Import from `app.models` for compatibility."""
from .base import Base, now, uid
from .locations import District, DistrictBoundary, Locality, Category
from .sources import Source, SourceRun
from .accounts import User, PasswordResetToken, ExternalIdentity, AuthAttempt, GoogleAuthAttempt, FacebookAuthAttempt, Bookmark, NotificationSub, Notification
from .news import News, NewsDistrict, NewsImage, TranslationLog, Log
from .jobs import JobDistrict, Job, RecruitmentEvent, JobUpdate, OfficialDocument
from .ads import Advertiser, Ad, AdEvent
from .content import Education, Scheme, TouristSpot, EventItem
from .ai import AiConversation, AiMessage
from .analytics import AnalyticsEvent

__all__ = [
    "Base", "now", "uid",
    "District",
    "DistrictBoundary",
    "Locality",
    "Category",
    "Source",
    "SourceRun",
    "User",
    "PasswordResetToken",
    "ExternalIdentity",
    "AuthAttempt",
    "GoogleAuthAttempt",
    "FacebookAuthAttempt",
    "Bookmark",
    "NotificationSub",
    "Notification",
    "News",
    "NewsDistrict",
    "NewsImage",
    "TranslationLog",
    "Log",
    "JobDistrict",
    "Job",
    "RecruitmentEvent",
    "JobUpdate",
    "OfficialDocument",
    "Advertiser",
    "Ad",
    "AdEvent",
    "Education",
    "Scheme",
    "TouristSpot",
    "EventItem",
    "AiConversation",
    "AiMessage",
    "AnalyticsEvent",
]
