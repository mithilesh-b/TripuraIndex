"""Authenticated account, bookmark, advertising and notification routes."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..controllers import accounts
from ..controllers.auth import current_user
from ..database import get_db

router = APIRouter()


@router.get("/api/me")
def me(u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.me(db, u)


@router.patch("/api/me")
def patch_me(payload: dict, u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.patch_me(db, u, payload)


@router.delete("/api/auth/account")
def delete_account(u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.delete_account(db, u)


@router.post("/api/bookmarks")
def bookmark(p: dict, u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.toggle_bookmark(db, u, p)


@router.post("/api/advertise/submit")
def ad_submit(p: dict, u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.submit_advertisement(db, u, p)


@router.post("/api/ads/enquire/{slug}")
def enquire(slug: str, db: Session = Depends(get_db)):
    return accounts.enquire_ad(db, slug)


@router.post("/api/notifications/subscribe")
def notif(p: dict, u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.subscribe_notifications(db, u, p)


@router.get("/api/notifications")
def notifs(u=Depends(current_user), db: Session = Depends(get_db)):
    return accounts.list_notifications(db, u)
