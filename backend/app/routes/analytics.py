"""Public analytics collection and admin-only analytics reporting."""
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..controllers import analytics
from ..controllers.auth import admin_user
from ..database import get_db

router = APIRouter(tags=["analytics"])


class CollectPayload(BaseModel):
    path: str = Field(min_length=1, max_length=500)
    title: str | None = Field(default=None, max_length=300)
    visitor_id: str | None = Field(default=None, max_length=128)
    session_id: str | None = Field(default=None, max_length=128)
    referrer: str | None = Field(default=None, max_length=2000)
    host: str | None = Field(default=None, max_length=255)
    utm_source: str | None = Field(default=None, max_length=160)
    utm_medium: str | None = Field(default=None, max_length=160)
    utm_campaign: str | None = Field(default=None, max_length=200)
    language: str | None = Field(default=None, max_length=60)


@router.post("/api/analytics/collect")
def collect(payload: CollectPayload, request: Request, db: Session = Depends(get_db)):
    return analytics.collect(db, payload.model_dump(), request)


@router.get("/api/admin/analytics/overview")
def admin_overview(
    days: int = Query(30, ge=1, le=365),
    u=Depends(admin_user),
    db: Session = Depends(get_db),
):
    return analytics.overview(db, days)
