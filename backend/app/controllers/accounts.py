"""Account, bookmark, advertising and notification business logic."""
import datetime

from fastapi import HTTPException
from fastapi.responses import JSONResponse

from .. import models as M
from ..utils.collectors import slugify, uniq_slug
from ..utils.helpers import ser
from .auth import me_payload


def me(db, u):
    return {"user": me_payload(u, db), "bookmarks": [ser(b) for b in db.query(M.Bookmark).filter_by(user_id=u.id).all()]}


def patch_me(db, u, payload):
    if "name" in payload and payload["name"]:
        u.name = str(payload["name"])[:120]
    if payload.get("lang") in ("en", "bn"):
        u.lang = payload["lang"]
    if "avatar_url" in payload:
        u.avatar_url = str(payload["avatar_url"])[:500] if payload["avatar_url"] else None
    if "district_slug" in payload:
        d = db.query(M.District).filter_by(slug=payload["district_slug"]).first() if payload["district_slug"] else None
        u.district_id = d.id if d else None
    db.commit()
    db.refresh(u)
    return {"user": me(db, u)["user"]}


def delete_account(db, u):
    db.query(M.Bookmark).filter_by(user_id=u.id).delete()
    db.query(M.PasswordResetToken).filter_by(user_id=u.id).delete()
    db.query(M.AiMessage).filter(
        M.AiMessage.conversation_id.in_(db.query(M.AiConversation.id).filter_by(user_id=u.id))
    ).delete(synchronize_session=False)
    db.query(M.AiConversation).filter_by(user_id=u.id).delete()
    db.query(M.Notification).filter_by(user_id=u.id).delete()
    db.query(M.NotificationSub).filter_by(user_id=u.id).delete()
    db.query(M.ExternalIdentity).filter_by(user_id=u.id).delete()
    db.query(M.AuthAttempt).filter_by(link_user_id=u.id).delete()
    db.query(M.GoogleAuthAttempt).filter_by(link_user_id=u.id).delete()
    db.query(M.FacebookAuthAttempt).filter_by(link_user_id=u.id).delete()
    db.delete(u)
    db.commit()
    r = JSONResponse(content={"ok": True})
    r.delete_cookie("ti_session", path="/")
    return r


def toggle_bookmark(db, u, p):
    ex = db.query(M.Bookmark).filter_by(
        user_id=u.id, item_type=p.get("item_type"), item_id=p.get("item_id")
    ).first()
    if ex:
        db.delete(ex)
        db.commit()
        return {"saved": False}
    db.add(M.Bookmark(user_id=u.id, item_type=p.get("item_type"), item_id=p.get("item_id")))
    db.commit()
    return {"saved": True}


def submit_advertisement(db, u, p):
    if not p.get("title"):
        raise HTTPException(400, "Title required")
    adv = db.query(M.Advertiser).filter_by(user_id=u.id).first()
    business_website = p.get("website") or p.get("link_url")
    if not adv:
        adv = M.Advertiser(
            user_id=u.id, business_name=p.get("business_name") or u.name or "Advertiser",
            email=u.email, phone=p.get("phone"), website=business_website,
        )
        db.add(adv)
        db.commit()
        db.refresh(adv)
    elif not adv.website and business_website:
        adv.website = business_website
        db.commit()
    d = db.query(M.District).filter_by(slug=p.get("district_slug")).first() if p.get("district_slug") else None

    def pd(v):
        try:
            return datetime.date.fromisoformat(v) if v else None
        except Exception:
            return None

    plan = p.get("plan") or "free"
    placement = p.get("placement") or ("homepage" if plan in ("standard", "featured", "premium") else "advertisements")
    a = M.Ad(
        slug=uniq_slug(db, M.Ad, slugify(p["title"])),
        advertiser_id=adv.id, title=p["title"], description=p.get("description"),
        category=p.get("category"), district_id=d.id if d else None,
        locality=p.get("locality"), image_url=p.get("image_url"), offer=p.get("offer"),
        terms=p.get("terms"), valid_from=pd(p.get("valid_from")), valid_to=pd(p.get("valid_to")),
        link_url=p.get("link_url"), phone=p.get("phone") or p.get("contact_phone"),
        plan=plan, placement=placement,
        status="pending",
    )
    db.add(a)
    db.commit()
    db.refresh(a)
    return ser(a)


def enquire_ad(db, slug):
    a = db.query(M.Ad).filter_by(slug=slug).first()
    if not a:
        raise HTTPException(404)
    a.enquiries = (a.enquiries or 0) + 1
    db.add(M.AdEvent(ad_id=a.id, kind="enquiry"))
    db.commit()
    return {"ok": True}


def subscribe_notifications(db, u, p):
    n = db.query(M.NotificationSub).filter_by(user_id=u.id).first()
    if not n:
        n = M.NotificationSub(user_id=u.id, topics=p.get("topics") or [], endpoint=p.get("endpoint"))
        db.add(n)
    else:
        n.topics = p.get("topics") or []
        n.endpoint = p.get("endpoint")
    db.commit()
    return {"ok": True, "topics": n.topics}


def list_notifications(db, u):
    return [
        ser(n) for n in db.query(M.Notification).filter_by(user_id=u.id)
        .order_by(M.Notification.created_at.desc()).all()
    ]
