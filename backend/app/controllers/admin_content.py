"""Administrative CRUD for content, advertisements, sources, taxonomy and accounts.

Every endpoint in this module is protected by the ``admin_user`` dependency in
``routes/admin_content.py``. Validation stays server-side: image uploads are
Pillow-validated before bytes are stored, URLs must be http(s), dates are parsed
strictly and destructive actions guard referenced records.
"""
import datetime as dt
import json
from urllib.parse import urlsplit

from fastapi import HTTPException
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError

from .. import models as M
from ..ingestion import models as I
from ..ingestion.fetcher import Fetcher
from ..utils.collectors import materialize_calendar, safe_public_url, slugify, uniq_slug
from ..utils.helpers import district_ids_for, dslug, in_district, job_summary, ser
from ..utils.job_categories import JOB_CATEGORIES
from ..utils.news_images import (
    IMAGE_PERMISSION_NOT_REQUESTED,
    IMAGE_PERMISSION_STORED,
    IMAGE_STATUS_FAILED,
    IMAGE_STATUS_STORED,
    MAX_IMAGE_BYTES,
    extract_article_image,
    fetch_validated_image,
    store_news_image,
    validate_image_bytes,
)
from ..utils.news_sections import NEWS_SECTIONS

NEWS_STATUSES = ("published", "pending", "rejected", "archived")
JOB_STATUSES = ("published", "pending", "expired", "rejected", "archived")
AD_STATUSES = ("pending", "approved", "rejected", "expired", "archived")
CONTENT_STATUSES = ("published", "pending", "draft", "archived", "rejected")
TRANSLATION_STATUSES = ("pending", "done", "failed")
JOB_TYPES = ("government", "private", "unspecified")
AD_PLANS = ("free", "standard", "featured", "premium")
AD_PLACEMENTS = ("homepage", "advertisements")
USER_ROLES = ("user", "admin")
SOURCE_KINDS = ("news", "jobs", "education", "tourism", "schemes")
SOURCE_METHODS = ("rss", "html", "api", "incremental", "manual")


# ---------------------------------------------------------------------------
# Parsing and validation helpers
# ---------------------------------------------------------------------------
def _text(value, maxlen=None, default=None):
    if value is None:
        return default
    if not isinstance(value, str):
        value = str(value)
    value = value.strip()
    if not value:
        return default
    return value[:maxlen] if maxlen else value


def _required_text(value, field, maxlen=None):
    result = _text(value, maxlen)
    if not result:
        raise HTTPException(400, f"{field} is required")
    return result


def _url(value, field, required=False, maxlen=2000):
    text = _text(value, maxlen)
    if not text:
        if required:
            raise HTTPException(400, f"{field} is required")
        return None
    parts = urlsplit(text)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise HTTPException(400, f"{field} must be an http(s) URL")
    return text


def _bool(value, default=False):
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    return str(value).strip().lower() in ("1", "true", "yes", "on")


def _int(value, field, default=None, min_value=None, max_value=None):
    if value is None or value == "":
        return default
    if isinstance(value, bool):
        raise HTTPException(400, f"{field} must be a whole number")
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise HTTPException(400, f"{field} must be a whole number")
    if min_value is not None and number < min_value:
        raise HTTPException(400, f"{field} must be at least {min_value}")
    if max_value is not None and number > max_value:
        raise HTTPException(400, f"{field} must be at most {max_value}")
    return number


def _float(value, field, default=None, min_value=None, max_value=None):
    if value is None or value == "":
        return default
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise HTTPException(400, f"{field} must be a number")
    if min_value is not None and number < min_value:
        raise HTTPException(400, f"{field} must be at least {min_value}")
    if max_value is not None and number > max_value:
        raise HTTPException(400, f"{field} must be at most {max_value}")
    return number


def _date(value, field):
    if value is None or value == "":
        return None
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    try:
        return dt.date.fromisoformat(str(value).strip()[:10])
    except ValueError:
        raise HTTPException(400, f"{field} must be a YYYY-MM-DD date")


def _datetime(value, field):
    if value is None or value == "":
        return None
    if isinstance(value, dt.datetime):
        parsed = value
    else:
        text = str(value).strip()
        if text.endswith("Z"):
            text = text[:-1] + "+00:00"
        try:
            parsed = dt.datetime.fromisoformat(text)
        except ValueError:
            try:
                parsed = dt.datetime.combine(dt.date.fromisoformat(text[:10]), dt.time())
            except ValueError:
                raise HTTPException(400, f"{field} must be an ISO date/time")
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return parsed


def _json_object(value, field):
    if value is None or value == "":
        return {}
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except ValueError:
            raise HTTPException(400, f"{field} must be valid JSON")
        if not isinstance(parsed, dict):
            raise HTTPException(400, f"{field} must be a JSON object")
        return parsed
    raise HTTPException(400, f"{field} must be a JSON object")


def _choice(value, allowed, field, default=None, allow_none=False):
    if value is None or value == "":
        if default is not None:
            return default
        if allow_none:
            return None
        raise HTTPException(400, f"{field} is required")
    text = str(value).strip()
    if text not in allowed:
        raise HTTPException(400, f"{field} must be one of: {', '.join(allowed)}")
    return text


def _page(page, limit):
    try:
        page = max(1, int(page or 1))
    except (TypeError, ValueError):
        page = 1
    try:
        limit = int(limit or 25)
    except (TypeError, ValueError):
        limit = 25
    return page, max(1, min(limit, 100))


def _get(db, model, record_id, label):
    record = db.get(model, record_id)
    if not record:
        raise HTTPException(404, f"{label} not found")
    return record


def _district(db, slug):
    text = _text(slug)
    if not text:
        return None
    district = db.query(M.District).filter_by(slug=text).first()
    if not district:
        raise HTTPException(400, "Unknown district")
    return district


def _source(db, source_id):
    text = _text(source_id)
    if not text:
        return None
    if not db.get(M.Source, text):
        raise HTTPException(400, "Unknown source")
    return text


def _unique(db, model, field, value, exclude_id=None):
    column = getattr(model, field)
    query = db.query(model).filter(column == value)
    if exclude_id:
        query = query.filter(model.id != exclude_id)
    if query.first():
        raise HTTPException(409, f"{field.replace('_', ' ').title()} already exists")


def _commit(db):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This change conflicts with an existing record")
    except Exception:
        db.rollback()
        raise


def _list_response(query, page, limit, serialiser):
    total = query.count()
    rows = query.offset((page - 1) * limit).limit(limit).all()
    return {"items": serialiser(rows), "total": total, "page": page, "limit": limit}


def _news_category_slugs(db):
    return {slug for (slug,) in db.query(M.Category.slug).filter_by(kind="news").all()}


def _ad_category_slugs(db):
    return {slug for (slug,) in db.query(M.Category.slug).filter_by(kind="advertisement").all()}


def _normalise_slug(value, fallback):
    base = slugify(_text(value, 180) or fallback)
    return base


# ---------------------------------------------------------------------------
# Metadata used by the admin interface
# ---------------------------------------------------------------------------
def meta(db):
    districts = db.query(M.District).order_by(M.District.name).all()
    news_categories = db.query(M.Category).filter_by(kind="news").order_by(M.Category.name).all()
    ad_categories = db.query(M.Category).filter_by(kind="advertisement").order_by(M.Category.name).all()
    job_labels = {
        "tripura-government": "Tripura Govt Jobs",
        "central-government": "Central Govt Jobs",
        "police-defence": "Police & Defence",
        "teaching": "Teaching & Faculty",
        "results": "Results & Answer Keys",
        "admit-cards": "Admit Cards & Hall Tickets",
        "private": "Private & Walk-ins",
    }
    sources = db.query(M.Source).order_by(M.Source.name).all()
    advertisers = db.query(M.Advertiser).order_by(M.Advertiser.business_name).all()
    return {
        "sources": [
            {"value": s.id, "label": f"{s.name} ({s.kind})"} for s in sources
        ],
        "advertisers": [
            {"value": a.id, "label": a.business_name} for a in advertisers
        ],
        "districts": [{"value": d.slug, "label": d.name} for d in districts],
        "news_categories": [{"value": c.slug, "label": c.name} for c in news_categories],
        "ad_categories": [{"value": c.slug, "label": c.name} for c in ad_categories],
        "news_sections": [{"value": s, "label": s.replace("-", " ").title()} for s in NEWS_SECTIONS],
        "job_categories": [{"value": c, "label": job_labels.get(c, c.replace("-", " ").title())} for c in JOB_CATEGORIES],
        "job_statuses": [{"value": s, "label": s.replace("-", " ").title()} for s in JOB_STATUSES],
        "news_statuses": [{"value": s, "label": s.replace("-", " ").title()} for s in NEWS_STATUSES],
        "ad_statuses": [{"value": s, "label": s.replace("-", " ").title()} for s in AD_STATUSES],
        "content_statuses": [{"value": s, "label": s.replace("-", " ").title()} for s in CONTENT_STATUSES],
        "translation_statuses": [{"value": s, "label": s.title()} for s in TRANSLATION_STATUSES],
        "job_types": [{"value": s, "label": s.title()} for s in JOB_TYPES],
        "plans": [{"value": s, "label": s.title()} for s in AD_PLANS],
        "placements": [{"value": s, "label": s.replace("-", " ").title()} for s in AD_PLACEMENTS],
        "roles": [{"value": s, "label": s.title()} for s in USER_ROLES],
        "source_kinds": [{"value": s, "label": s.title()} for s in SOURCE_KINDS],
        "source_methods": [{"value": s, "label": s.upper()} for s in SOURCE_METHODS],
        "notice_types": [
            {"value": "recruitment", "label": "Recruitment"},
            {"value": "result", "label": "Result"},
            {"value": "admit-card", "label": "Admit card"},
        ],
        "ingestion_adapters": [
            {"value": s, "label": s.title()} for s in ("auto", "html", "rss", "json", "browser", "tinyfish")
        ],
        "languages": [
            {"value": "en", "label": "English"},
            {"value": "bn", "label": "Bengali"},
        ],
        "category_kinds": [
            {"value": "news", "label": "News"},
            {"value": "advertisement", "label": "Advertisement"},
        ],
    }


# ---------------------------------------------------------------------------
# News
# ---------------------------------------------------------------------------
def _news_serialise(db, items):
    items = list(items)
    ids = [n.id for n in items]
    stored = set()
    if ids:
        stored = {
            news_id
            for (news_id,) in db.query(M.NewsImage.news_id).filter(M.NewsImage.news_id.in_(ids)).all()
        }
    districts = {d.id: d.slug for d in db.query(M.District).all()}
    return [
        {
            **ser(n),
            "district_slug": districts.get(n.district_id),
            "has_stored_image": n.id in stored,
            "image_local_url": f"/api/news/{n.slug}/image" if n.id in stored else None,
            "admin_image_url": f"/api/admin/news/{n.id}/image" if n.id in stored else None,
        }
        for n in items
    ]


def _news_detail(db, record):
    item = _news_serialise(db, [record])[0]
    item["district_slugs"] = sorted(
        {dslug(db, value) for value in district_ids_for(db, "news", record) if value}
    )
    stored = db.get(M.NewsImage, record.id)
    item["stored_image"] = (
        {
            key: (value.isoformat() if isinstance(value, (dt.datetime, dt.date)) else value)
            for key, value in {
                "content_type": stored.content_type,
                "byte_size": stored.byte_size,
                "width": stored.width,
                "height": stored.height,
                "sha256": stored.sha256,
                "source_url": stored.source_url,
                "fetched_at": stored.fetched_at,
            }.items()
        }
        if stored
        else None
    )
    item["translation_logs"] = [
        ser(log)
        for log in db.query(M.TranslationLog)
        .filter_by(item_type="news", item_id=record.id)
        .order_by(M.TranslationLog.created_at.desc())
        .limit(10)
        .all()
    ]
    return item


def news_list(db, q=None, status=None, section=None, category=None, district=None,
              publisher=None, has_image=None, page=1, limit=25, sort=None):
    page, limit = _page(page, limit)
    query = db.query(M.News)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.News.title.ilike(like), M.News.title_bn.ilike(like),
            M.News.summary.ilike(like), M.News.publisher.ilike(like), M.News.slug.ilike(like),
        ))
    if status:
        query = query.filter(M.News.status == status)
    if section:
        query = query.filter(M.News.section == section)
    if category:
        query = query.filter(M.News.category == category)
    if publisher:
        query = query.filter(M.News.publisher.ilike(f"%{publisher}%"))
    if district:
        condition = in_district(db, "news", M.News, district)
        if condition is None:
            return {"items": [], "total": 0, "page": page, "limit": limit}
        query = query.filter(condition)
    if has_image in ("1", "true", 1, True):
        query = query.join(M.NewsImage, M.NewsImage.news_id == M.News.id)
    elif has_image in ("0", "false", 0, False):
        query = query.outerjoin(M.NewsImage, M.NewsImage.news_id == M.News.id).filter(M.NewsImage.news_id == None)  # noqa: E711
    ordering = {
        "created_at": (M.News.created_at.desc(), M.News.id.desc()),
        "published_at": (func.coalesce(M.News.published_at, M.News.created_at).desc(), M.News.id.desc()),
        "title": (M.News.title.asc(), M.News.id.asc()),
        "status": (M.News.status.asc(), M.News.created_at.desc()),
    }.get(sort or "published_at", (func.coalesce(M.News.published_at, M.News.created_at).desc(), M.News.id.desc()))
    query = query.order_by(*ordering)
    return _list_response(query, page, limit, lambda rows: _news_serialise(db, rows))


def news_get(db, news_id):
    return _news_detail(db, _get(db, M.News, news_id, "News"))


def _apply_news(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 500)
        record.source_url = _url(data.get("source_url"), "Source URL", required=True)
        record.status = _choice(data.get("status"), NEWS_STATUSES, "Status", default="pending")
        record.language = _text(data.get("language"), 16, "en")
        record.confidence = _float(data.get("confidence"), "Confidence", 0.9, 0, 1)
        record.translation_status = _choice(
            data.get("translation_status"), TRANSLATION_STATUSES, "Translation status",
            default="pending", allow_none=True,
        )
        record.is_top = _bool(data.get("is_top"), False)
        record.organizations = []
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 500)
        if "source_url" in data:
            url = _url(data.get("source_url"), "Source URL", required=True)
            _unique(db, M.News, "source_url", url, record.id)
            record.source_url = url
        if "status" in data:
            record.status = _choice(data.get("status"), NEWS_STATUSES, "Status")
        if "language" in data:
            record.language = _text(data.get("language"), 16, "en") or "en"
        if "confidence" in data:
            record.confidence = _float(data.get("confidence"), "Confidence", 0.9, 0, 1)
        if "translation_status" in data:
            record.translation_status = _choice(
                data.get("translation_status"), TRANSLATION_STATUSES,
                "Translation status", allow_none=True,
            )
        if "is_top" in data:
            record.is_top = _bool(data.get("is_top"), False)

    for field, maxlen in (
        ("title_bn", 500), ("summary", None), ("summary_bn", None), ("body_excerpt", None),
        ("publisher", 200), ("publisher_section", 300), ("image_credit", 200),
        ("image_source", 200), ("image_alt_text", 500),
    ):
        if field in data:
            setattr(record, field, _text(data.get(field), maxlen))

    if "canonical_url" in data:
        record.canonical_url = _url(data.get("canonical_url"), "Canonical URL")
    if "category" in data:
        category = _text(data.get("category"), 80)
        if category and category not in _news_category_slugs(db):
            raise HTTPException(400, "Unknown news category")
        record.category = category
    if "section" in data:
        section = _text(data.get("section"), 40)
        if section and section not in NEWS_SECTIONS:
            raise HTTPException(400, "Unknown news section")
        record.section = section
    if "source_id" in data:
        record.source_id = _source(db, data.get("source_id"))
    if "organizations" in data:
        value = data.get("organizations")
        if value is None:
            value = []
        if isinstance(value, str):
            value = [part.strip() for part in value.replace("\n", ",").split(",")]
        if not isinstance(value, list):
            raise HTTPException(400, "Organizations must be a list")
        record.organizations = [_text(item, 200) for item in value if _text(item, 200)][:50]
    if "published_at" in data:
        record.published_at = _datetime(data.get("published_at"), "Published at")
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.News, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.News, _normalise_slug(record.title, "news"))

    if "district_slug" in data or "district_id" in data:
        district = None
        if data.get("district_slug"):
            district = _district(db, data.get("district_slug"))
        elif data.get("district_id"):
            district = db.get(M.District, data.get("district_id"))
            if not district:
                raise HTTPException(400, "Unknown district")
        record.district_id = district.id if district else None
        if not creating:
            db.query(M.NewsDistrict).filter_by(news_id=record.id).delete(synchronize_session=False)
            if district:
                db.add(M.NewsDistrict(news_id=record.id, district_id=district.id))

    if "image_url" in data:
        image_url = _url(data.get("image_url"), "Image URL")
        record.image_url = image_url
        if not creating and not db.get(M.NewsImage, record.id):
            record.image_status = "missing"
            record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED

    if creating:
        if record.status == "published" and record.published_at is None:
            record.published_at = M.now()
        record.image_status = "missing"
        record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED
    else:
        if "status" in data and record.status == "published" and record.published_at is None:
            record.published_at = M.now()


def news_create(db, data):
    record = M.News()
    _apply_news(db, record, data, creating=True)
    db.add(record)
    try:
        db.flush()
        if record.district_id:
            db.add(M.NewsDistrict(news_id=record.id, district_id=record.district_id))
        _commit(db)
    except HTTPException:
        db.rollback()
        raise
    db.refresh(record)
    return _news_detail(db, record)


def news_update(db, news_id, data):
    record = _get(db, M.News, news_id, "News")
    _apply_news(db, record, data, creating=False)
    _commit(db)
    db.refresh(record)
    return _news_detail(db, record)


def news_delete(db, news_id):
    record = _get(db, M.News, news_id, "News")
    db.query(M.NewsDistrict).filter_by(news_id=record.id).delete(synchronize_session=False)
    db.query(M.NewsImage).filter_by(news_id=record.id).delete(synchronize_session=False)
    db.query(M.TranslationLog).filter_by(item_type="news", item_id=record.id).delete(synchronize_session=False)
    db.query(M.Bookmark).filter_by(item_type="news", item_id=record.id).delete(synchronize_session=False)
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": news_id}


def news_image_bytes(db, news_id):
    record = _get(db, M.News, news_id, "News")
    stored = db.get(M.NewsImage, record.id)
    if not stored:
        raise HTTPException(404, "Image not found")
    return bytes(stored.data), stored.content_type, stored.byte_size


def _allowed_image_hosts(db, record):
    from .admin import _allowed_hosts_for_news
    return _allowed_hosts_for_news(db, record)


def news_fetch_image(db, news_id, data):
    record = _get(db, M.News, news_id, "News")
    requested_url = _url((data or {}).get("image_url") if isinstance(data, dict) else None, "Image URL")
    credit = _text((data or {}).get("credit") if isinstance(data, dict) else None, 200)
    alt_text = _text((data or {}).get("alt_text") if isinstance(data, dict) else None, 500)
    if requested_url:
        record.image_url = requested_url
    image_url = requested_url or record.image_url
    fetcher = Fetcher(_allowed_image_hosts(db, record))
    stored = False
    try:
        if not image_url:
            try:
                response = fetcher.get(record.source_url)
            except Exception:
                response = None
            if response is None or response.status != 200:
                record.image_status = IMAGE_STATUS_FAILED
                _commit(db)
                raise HTTPException(422, "Could not fetch the article page to find a publisher image")
            from bs4 import BeautifulSoup
            soup = BeautifulSoup(response.body, "html.parser")
            meta = extract_article_image(soup, response.url)
            if not meta:
                record.image_status = "unavailable"
                record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED
                _commit(db)
                raise HTTPException(422, "No publisher image was found in the article metadata")
            image_url = meta["image_url"]
            record.image_url = image_url
            record.image_source = meta.get("image_source")
            record.image_alt_text = alt_text or meta.get("image_alt_text") or record.title
        image = fetch_validated_image(fetcher, image_url)
        if not image:
            record.image_status = IMAGE_STATUS_FAILED
            record.image_permission_status = "publisher_image_unavailable"
            _commit(db)
            raise HTTPException(422, "The image could not be fetched or failed validation")
        stored = True
        record.image_source = record.image_source or "admin_fetch"
        record.image_alt_text = alt_text or record.image_alt_text or record.title
        record.image_credit = credit or record.image_credit or record.publisher or "Publisher"
        store_news_image(db, record, {**image, "source_url": image_url})
        record.image_status = IMAGE_STATUS_STORED
        record.image_permission_status = IMAGE_PERMISSION_STORED
        _commit(db)
    finally:
        fetcher.close()
    db.refresh(record)
    return _news_detail(db, record) if stored else _news_detail(db, record)


def news_upload_image(db, news_id, upload, credit=None, source_url=None, alt_text=None):
    record = _get(db, M.News, news_id, "News")
    body = upload.file.read(MAX_IMAGE_BYTES + 1)
    validated = validate_image_bytes(body)
    if not validated:
        raise HTTPException(
            400,
            "Upload a valid image (JPEG, PNG, WEBP, GIF or AVIF) between 64x64 and 30MP, maximum 5 MB",
        )
    source = _url(source_url, "Source URL")
    label = _text(credit, 200) or record.publisher or "Publisher"
    store_news_image(db, record, {**validated, "source_url": source or "admin_upload"})
    record.image_url = record.image_url or source
    record.image_credit = label
    record.image_alt_text = _text(alt_text, 500) or record.image_alt_text or record.title
    record.image_source = record.image_source or "admin_upload"
    record.image_status = IMAGE_STATUS_STORED
    record.image_permission_status = IMAGE_PERMISSION_STORED
    _commit(db)
    db.refresh(record)
    return _news_detail(db, record)


def news_remove_image(db, news_id):
    record = _get(db, M.News, news_id, "News")
    stored = db.get(M.NewsImage, record.id)
    if stored:
        db.delete(stored)
    record.image_status = "removed"
    record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED
    _commit(db)
    db.refresh(record)
    return _news_detail(db, record)


# ---------------------------------------------------------------------------
# Jobs
# ---------------------------------------------------------------------------
def _sync_deadline_event(db, job, old_value):
    if old_value == job.deadline:
        return
    closing = (
        db.query(M.RecruitmentEvent)
        .filter_by(job_id=job.id, kind="closing")
        .order_by(M.RecruitmentEvent.event_date.desc())
        .first()
    )
    if job.deadline and closing:
        closing.previous_date = old_value
        closing.event_date = job.deadline
    elif job.deadline:
        materialize_calendar(db, job)


def jobs_list(db, q=None, status=None, job_type=None, category=None, district=None,
              source_id=None, page=1, limit=25, sort=None):
    page, limit = _page(page, limit)
    query = db.query(M.Job)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.Job.title.ilike(like), M.Job.title_bn.ilike(like),
            M.Job.organization.ilike(like), M.Job.slug.ilike(like),
        ))
    if status:
        query = query.filter(M.Job.status == status)
    if job_type:
        query = query.filter(M.Job.job_type == job_type)
    if source_id:
        query = query.filter(M.Job.source_id == source_id)
    if district:
        condition = in_district(db, "jobs", M.Job, district)
        if condition is None:
            return {"items": [], "total": 0, "page": page, "limit": limit}
        query = query.filter(condition)
    ordering = {
        "created_at": (M.Job.created_at.desc(), M.Job.id.desc()),
        "deadline": (M.Job.deadline.asc().nullslast(), M.Job.id.asc()),
        "title": (M.Job.title.asc(), M.Job.id.asc()),
    }.get(sort or "created_at", (M.Job.created_at.desc(), M.Job.id.desc()))
    query = query.order_by(*ordering)
    if category:
        from ..utils.job_categories import job_categories
        if category not in JOB_CATEGORIES:
            raise HTTPException(400, "Unknown recruitment category")
        all_rows = query.all()
        filtered = [j for j in all_rows if category in job_categories(j)]
        total = len(filtered)
        rows = filtered[(page - 1) * limit:(page - 1) * limit + limit]
        items = [job_summary(db, j) for j in rows]
        return {"items": items, "total": total, "page": page, "limit": limit}
    return _list_response(query, page, limit, lambda rows: [job_summary(db, j) for j in rows])


def jobs_get(db, job_id):
    job = _get(db, M.Job, job_id, "Job")
    from ..utils.job_categories import job_categories
    summary = job_summary(db, job)
    evidence = job.evidence or {}
    return {
        **summary,
        "job_category": evidence.get("job_category") or (summary.get("categories") or [None])[0],
        "district_slugs": sorted(
            {dslug(db, value) for value in district_ids_for(db, "jobs", job) if value}
        ),
        "updates": [ser(u) for u in db.query(M.JobUpdate).filter_by(job_id=job.id).order_by(M.JobUpdate.created_at.desc()).all()],
        "documents": [ser(d) for d in db.query(M.OfficialDocument).filter_by(job_id=job.id).all()],
        "calendar_events": [ser(e) for e in db.query(M.RecruitmentEvent).filter_by(job_id=job.id).all()],
    }


def _apply_job(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 500)
        record.job_type = _choice(data.get("job_type"), JOB_TYPES, "Job type", default="government")
        record.status = _choice(data.get("status"), JOB_STATUSES, "Status", default="pending")
        record.confidence = _float(data.get("confidence"), "Confidence", 0.85, 0, 1)
        record.translation_status = _choice(
            data.get("translation_status"), TRANSLATION_STATUSES, "Translation status",
            default="pending", allow_none=True,
        )
        record.evidence = {}
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 500)
        if "job_type" in data:
            record.job_type = _choice(data.get("job_type"), JOB_TYPES, "Job type")
        if "status" in data:
            record.status = _choice(data.get("status"), JOB_STATUSES, "Status")
        if "confidence" in data:
            record.confidence = _float(data.get("confidence"), "Confidence", 0.85, 0, 1)
        if "translation_status" in data:
            record.translation_status = _choice(
                data.get("translation_status"), TRANSLATION_STATUSES,
                "Translation status", allow_none=True,
            )

    for field, maxlen in (
        ("title_bn", 500), ("organization", 300), ("post_name", 300),
        ("advertisement_no", 200), ("qualification", None), ("age_limit", 200),
        ("salary", 300), ("experience", None), ("fee", 200), ("selection_process", None),
    ):
        if field in data:
            setattr(record, field, _text(data.get(field), maxlen))

    if "vacancies" in data:
        record.vacancies = _int(data.get("vacancies"), "Vacancies", None, 0, 1_000_000)
    for field in ("notification_url", "apply_url", "source_url"):
        if field in data:
            setattr(record, field, _url(data.get(field), field.replace("_", " ").title()))

    old_deadline = record.deadline
    old_start = record.application_start
    if "application_start" in data:
        record.application_start = _date(data.get("application_start"), "Application start")
    if "deadline" in data:
        record.deadline = _date(data.get("deadline"), "Deadline")
    if record.application_start and record.deadline and record.application_start > record.deadline:
        raise HTTPException(400, "Application start must be on or before the deadline")

    if "source_id" in data:
        record.source_id = _source(db, data.get("source_id"))
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.Job, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.Job, _normalise_slug(record.title, "job"))

    if creating or "district_slug" in data or "district_id" in data:
        district = None
        if data.get("district_slug"):
            district = _district(db, data.get("district_slug"))
        elif data.get("district_id"):
            district = db.get(M.District, data.get("district_id"))
            if not district:
                raise HTTPException(400, "Unknown district")
        record.district_id = district.id if district else None
        if not creating:
            db.query(M.JobDistrict).filter_by(job_id=record.id).delete(synchronize_session=False)
        if district and not creating:
            db.add(M.JobDistrict(job_id=record.id, district_id=district.id))

    evidence = dict(record.evidence or {})
    if "evidence" in data:
        override = data.get("evidence")
        if override is None:
            evidence = {}
        elif isinstance(override, str):
            override = _json_object(override, "Evidence")
            evidence = dict(override)
        elif isinstance(override, dict):
            evidence = dict(override)
        else:
            raise HTTPException(400, "Evidence must be a JSON object")
    if "job_category" in data:
        value = _text(data.get("job_category"), 60)
        if value:
            if value not in JOB_CATEGORIES:
                raise HTTPException(400, "Unknown recruitment category")
            evidence["job_category"] = value
        else:
            evidence.pop("job_category", None)
    if "notice_type" in data:
        value = _text(data.get("notice_type"), 30)
        if value:
            if value not in ("recruitment", "result", "admit-card"):
                raise HTTPException(400, "Unknown notice type")
            evidence["notice_type"] = value
            evidence["notice_type_locked"] = True
        else:
            evidence.pop("notice_type", None)
            evidence.pop("notice_type_locked", None)
    record.evidence = evidence

    if creating and record.status == "published" and "deadline" not in data:
        record.deadline = record.deadline


def jobs_create(db, data):
    record = M.Job()
    _apply_job(db, record, data, creating=True)
    db.add(record)
    try:
        db.flush()
        materialize_calendar(db, record)
        if record.district_id:
            db.add(M.JobDistrict(job_id=record.id, district_id=record.district_id))
        _commit(db)
    except HTTPException:
        db.rollback()
        raise
    db.refresh(record)
    return jobs_get(db, record.id)


def jobs_update(db, job_id, data):
    record = _get(db, M.Job, job_id, "Job")
    old_deadline = record.deadline
    old_start = record.application_start
    _apply_job(db, record, data, creating=False)
    if "deadline" in data and record.deadline != old_deadline:
        db.add(M.JobUpdate(
            job_id=record.id, field="deadline",
            old_value=str(old_deadline) if old_deadline else None,
            new_value=str(record.deadline) if record.deadline else None,
            note="Updated in admin panel",
        ))
        _sync_deadline_event(db, record, old_deadline)
    if "application_start" in data and record.application_start != old_start:
        db.add(M.JobUpdate(
            job_id=record.id, field="application_start",
            old_value=str(old_start) if old_start else None,
            new_value=str(record.application_start) if record.application_start else None,
            note="Updated in admin panel",
        ))
        materialize_calendar(db, record)
    _commit(db)
    db.refresh(record)
    return jobs_get(db, record.id)


def jobs_delete(db, job_id):
    record = _get(db, M.Job, job_id, "Job")
    db.query(M.JobDistrict).filter_by(job_id=record.id).delete(synchronize_session=False)
    db.query(M.RecruitmentEvent).filter_by(job_id=record.id).delete(synchronize_session=False)
    db.query(M.JobUpdate).filter_by(job_id=record.id).delete(synchronize_session=False)
    db.query(M.OfficialDocument).filter_by(job_id=record.id).delete(synchronize_session=False)
    db.query(M.Bookmark).filter_by(item_type="job", item_id=record.id).delete(synchronize_session=False)
    db.query(M.TranslationLog).filter_by(item_type="job", item_id=record.id).delete(synchronize_session=False)
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": job_id}


# ---------------------------------------------------------------------------
# Advertisers and advertisements
# ---------------------------------------------------------------------------
def _advertiser_serialise(advertiser):
    return ser(advertiser)


def _ad_serialise(db, ads, detail=False):
    ads = list(ads)
    ids = {a.advertiser_id for a in ads if a.advertiser_id}
    advertisers = {}
    if ids:
        advertisers = {a.id: a for a in db.query(M.Advertiser).filter(M.Advertiser.id.in_(ids)).all()}
    districts = {d.id: d.slug for d in db.query(M.District).all()}
    out = []
    for ad in ads:
        adv = advertisers.get(ad.advertiser_id)
        row = {
            **ser(ad),
            "district_slug": districts.get(ad.district_id),
            "business_name": adv.business_name if adv else None,
            "contact_name": adv.contact_name if adv else None,
            "advertiser_email": adv.email if adv else None,
            "advertiser_phone": adv.phone if adv else None,
            "website": adv.website if adv else None,
            "advertiser": _advertiser_serialise(adv) if adv else None,
        }
        if detail:
            row["events"] = [
                ser(event)
                for event in db.query(M.AdEvent)
                .filter_by(ad_id=ad.id)
                .order_by(M.AdEvent.created_at.desc())
                .limit(50)
                .all()
            ]
        out.append(row)
    return out


def advertisers_list(db, q=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.Advertiser)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.Advertiser.business_name.ilike(like), M.Advertiser.contact_name.ilike(like),
            M.Advertiser.email.ilike(like), M.Advertiser.phone.ilike(like),
        ))
    query = query.order_by(M.Advertiser.business_name.asc())
    ad_counts = dict(
        db.query(M.Ad.advertiser_id, func.count(M.Ad.id)).group_by(M.Ad.advertiser_id).all()
    )
    result = _list_response(
        query, page, limit,
        lambda rows: [{**ser(adv), "ads_count": ad_counts.get(adv.id, 0)} for adv in rows],
    )
    return result


def advertisers_get(db, advertiser_id):
    advertiser = _get(db, M.Advertiser, advertiser_id, "Advertiser")
    ads = db.query(M.Ad).filter_by(advertiser_id=advertiser.id).all()
    return {**ser(advertiser), "ads": _ad_serialise(db, ads), "ads_count": len(ads)}


def _advertiser_fields(data, *, prefix=""):
    mapping = {
        "business_name": "business_name",
        "contact_name": "contact_name",
        "email": "email",
        "phone": "phone",
        "advertiser_email": "email",
        "advertiser_phone": "phone",
        "website": "website",
    }
    out = {}
    for source, column in mapping.items():
        if source in data:
            value = data.get(source)
            if column == "website":
                out[column] = _url(value, "Website")
            elif column == "email":
                out[column] = _text(value, 200)
            else:
                out[column] = _text(value, 300)
    return out


def advertisers_create(db, data):
    name = _required_text(data.get("business_name"), "Business name", 300)
    fields = _advertiser_fields(data)
    _unique(db, M.Advertiser, "business_name", name)
    advertiser = M.Advertiser(business_name=name, **{k: v for k, v in fields.items() if k != "business_name"})
    db.add(advertiser)
    _commit(db)
    db.refresh(advertiser)
    return {**ser(advertiser), "ads_count": 0}


def advertisers_update(db, advertiser_id, data):
    advertiser = _get(db, M.Advertiser, advertiser_id, "Advertiser")
    if "business_name" in data:
        name = _required_text(data.get("business_name"), "Business name", 300)
        _unique(db, M.Advertiser, "business_name", name, advertiser.id)
        advertiser.business_name = name
    for field, value in _advertiser_fields(data).items():
        if field == "business_name":
            continue
        setattr(advertiser, field, value)
    _commit(db)
    db.refresh(advertiser)
    return advertisers_get(db, advertiser.id)


def advertisers_delete(db, advertiser_id):
    advertiser = _get(db, M.Advertiser, advertiser_id, "Advertiser")
    if db.query(M.Ad).filter_by(advertiser_id=advertiser.id).first():
        raise HTTPException(409, "This advertiser still has advertisements; reassign or delete them first")
    db.delete(advertiser)
    _commit(db)
    return {"ok": True, "id": advertiser_id}


def ads_list(db, q=None, status=None, placement=None, plan=None, category=None,
             district=None, advertiser_id=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.Ad)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.Ad.title.ilike(like), M.Ad.title_bn.ilike(like),
            M.Ad.description.ilike(like), M.Ad.slug.ilike(like),
        ))
    if status:
        query = query.filter(M.Ad.status == status)
    if placement:
        query = query.filter(M.Ad.placement == placement)
    if plan:
        query = query.filter(M.Ad.plan == plan)
    if category:
        query = query.filter(M.Ad.category == category)
    if advertiser_id:
        query = query.filter(M.Ad.advertiser_id == advertiser_id)
    if district:
        district_row = _district(db, district)
        if district_row:
            query = query.filter(M.Ad.district_id == district_row.id)
    query = query.order_by(M.Ad.created_at.desc(), M.Ad.id.desc())
    return _list_response(query, page, limit, lambda rows: _ad_serialise(db, rows))


def ads_get(db, ad_id):
    ad = _get(db, M.Ad, ad_id, "Advertisement")
    return _ad_serialise(db, [ad], detail=True)[0]


def _apply_ad(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 300)
        record.plan = _choice(data.get("plan"), AD_PLANS, "Plan", default="free")
        record.placement = _choice(
            data.get("placement"), AD_PLACEMENTS, "Placement",
            default="homepage" if record.plan in ("standard", "featured", "premium") else "advertisements",
        )
        record.status = _choice(data.get("status"), AD_STATUSES, "Status", default="pending")
        record.translation_status = _choice(
            data.get("translation_status"), TRANSLATION_STATUSES, "Translation status",
            default="pending", allow_none=True,
        )
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 300)
        if "plan" in data:
            record.plan = _choice(data.get("plan"), AD_PLANS, "Plan")
        if "placement" in data:
            record.placement = _choice(data.get("placement"), AD_PLACEMENTS, "Placement")
        if "status" in data:
            record.status = _choice(data.get("status"), AD_STATUSES, "Status")
        if "translation_status" in data:
            record.translation_status = _choice(
                data.get("translation_status"), TRANSLATION_STATUSES,
                "Translation status", allow_none=True,
            )

    for field, maxlen in (
        ("title_bn", 300), ("description", None), ("locality", 200),
        ("offer", 300), ("terms", None), ("phone", 60),
    ):
        if field in data:
            setattr(record, field, _text(data.get(field), maxlen))
    for field in ("image_url", "link_url"):
        if field in data:
            setattr(record, field, _url(data.get(field), field.replace("_", " ").title()))
    if "category" in data:
        category = _text(data.get("category"), 120)
        if category and category not in _ad_category_slugs(db):
            raise HTTPException(400, "Unknown advertisement category")
        record.category = category
    if creating or "district_slug" in data or "district_id" in data:
        district = None
        if data.get("district_slug"):
            district = _district(db, data.get("district_slug"))
        elif data.get("district_id"):
            district = db.get(M.District, data.get("district_id"))
            if not district:
                raise HTTPException(400, "Unknown district")
        record.district_id = district.id if district else None
    if "valid_from" in data:
        record.valid_from = _date(data.get("valid_from"), "Valid from")
    if "valid_to" in data:
        record.valid_to = _date(data.get("valid_to"), "Valid to")
    if record.valid_from and record.valid_to and record.valid_to < record.valid_from:
        raise HTTPException(400, "Valid to must be on or after valid from")
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.Ad, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.Ad, _normalise_slug(record.title, "advertisement"))


def _resolve_ad_advertiser(db, data, existing_ad=None):
    advertiser_fields = _advertiser_fields(data)
    advertiser = None
    if "advertiser_id" in data:
        advertiser_id = _text(data.get("advertiser_id"))
        if advertiser_id:
            advertiser = db.get(M.Advertiser, advertiser_id)
            if not advertiser:
                raise HTTPException(400, "Unknown advertiser")
        return advertiser
    if existing_ad is not None and existing_ad.advertiser_id:
        advertiser = db.get(M.Advertiser, existing_ad.advertiser_id)
    if advertiser:
        for field, value in advertiser_fields.items():
            if field in data:
                setattr(advertiser, field, value)
        return advertiser
    if advertiser_fields.get("business_name"):
        advertiser = M.Advertiser(business_name=advertiser_fields["business_name"])
        for field, value in advertiser_fields.items():
            if field != "business_name":
                setattr(advertiser, field, value)
        db.add(advertiser)
        db.flush()
        return advertiser
    if existing_ad is not None and data.get("business_name") is None and "advertiser_id" in data:
        return None
    return None


def ads_create(db, data):
    record = M.Ad()
    _apply_ad(db, record, data, creating=True)
    advertiser = _resolve_ad_advertiser(db, data)
    record.advertiser_id = advertiser.id if advertiser else None
    db.add(record)
    _commit(db)
    db.refresh(record)
    return ads_get(db, record.id)


def ads_update(db, ad_id, data):
    record = _get(db, M.Ad, ad_id, "Advertisement")
    _apply_ad(db, record, data, creating=False)
    advertiser = _resolve_ad_advertiser(db, data, record)
    if advertiser is not None or "advertiser_id" in data:
        record.advertiser_id = advertiser.id if advertiser else None
    _commit(db)
    db.refresh(record)
    return ads_get(db, record.id)


def ads_delete(db, ad_id):
    record = _get(db, M.Ad, ad_id, "Advertisement")
    db.query(M.AdEvent).filter_by(ad_id=record.id).delete(synchronize_session=False)
    db.query(M.TranslationLog).filter_by(item_type="advertisement", item_id=record.id).delete(synchronize_session=False)
    db.query(M.Bookmark).filter_by(item_type="advertisement", item_id=record.id).delete(synchronize_session=False)
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": ad_id}


# ---------------------------------------------------------------------------
# Education, schemes, events and tourism
# ---------------------------------------------------------------------------
def _simple_status(data, creating, allowed, default="published"):
    if creating:
        return _choice(data.get("status"), allowed, "Status", default=default)
    if "status" in data:
        return _choice(data.get("status"), allowed, "Status")
    return None


def education_list(db, q=None, status=None, district=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.Education)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.Education.title.ilike(like), M.Education.summary.ilike(like),
            M.Education.organization.ilike(like), M.Education.slug.ilike(like),
        ))
    if status:
        query = query.filter(M.Education.status == status)
    if district:
        row = _district(db, district)
        if row:
            query = query.filter(or_(M.Education.district_id == row.id, M.Education.district_id == None))  # noqa: E711
    query = query.order_by(M.Education.published_at.desc().nullslast(), M.Education.id.desc())
    districts = {d.id: d.slug for d in db.query(M.District).all()}
    return _list_response(
        query, page, limit,
        lambda rows: [{**ser(e), "district_slug": districts.get(e.district_id)} for e in rows],
    )


def education_get(db, record_id):
    record = _get(db, M.Education, record_id, "Education record")
    return {**ser(record), "district_slug": dslug(db, record.district_id)}


def _apply_education(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 500)
        record.status = _simple_status(data, True, CONTENT_STATUSES)
        record.translation_status = _choice(
            data.get("translation_status"), TRANSLATION_STATUSES,
            "Translation status", default="pending", allow_none=True,
        )
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 500)
        status = _simple_status(data, False, CONTENT_STATUSES)
        if status:
            record.status = status
        if "translation_status" in data:
            record.translation_status = _choice(
                data.get("translation_status"), TRANSLATION_STATUSES,
                "Translation status", allow_none=True,
            )
    if "title_bn" in data:
        record.title_bn = _text(data.get("title_bn"), 500)
    if "summary" in data:
        record.summary = _text(data.get("summary"))
    if "organization" in data:
        record.organization = _text(data.get("organization"), 300)
    if "source_url" in data:
        record.source_url = _url(data.get("source_url"), "Source URL")
    if "published_at" in data:
        record.published_at = _datetime(data.get("published_at"), "Published at")
    if creating and record.status == "published" and record.published_at is None:
        record.published_at = M.now()
    if creating or "district_slug" in data:
        record.district_id = _district(db, data.get("district_slug")).id if _text(data.get("district_slug")) else None
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.Education, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.Education, _normalise_slug(record.title, "education"))


def education_create(db, data):
    record = M.Education()
    _apply_education(db, record, data, creating=True)
    db.add(record)
    _commit(db)
    db.refresh(record)
    return education_get(db, record.id)


def education_update(db, record_id, data):
    record = _get(db, M.Education, record_id, "Education record")
    _apply_education(db, record, data, creating=False)
    _commit(db)
    db.refresh(record)
    return education_get(db, record.id)


def education_delete(db, record_id):
    record = _get(db, M.Education, record_id, "Education record")
    db.query(M.TranslationLog).filter_by(item_type="education", item_id=record.id).delete(synchronize_session=False)
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": record_id}


def schemes_list(db, q=None, status=None, district=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.Scheme)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.Scheme.title.ilike(like), M.Scheme.summary.ilike(like), M.Scheme.slug.ilike(like),
        ))
    if status:
        query = query.filter(M.Scheme.status == status)
    if district:
        row = _district(db, district)
        if row:
            query = query.filter(or_(M.Scheme.district_id == row.id, M.Scheme.district_id == None))  # noqa: E711
    query = query.order_by(M.Scheme.title.asc(), M.Scheme.id.asc())
    districts = {d.id: d.slug for d in db.query(M.District).all()}
    return _list_response(
        query, page, limit,
        lambda rows: [{**ser(s), "district_slug": districts.get(s.district_id)} for s in rows],
    )


def schemes_get(db, record_id):
    record = _get(db, M.Scheme, record_id, "Scheme")
    return {**ser(record), "district_slug": dslug(db, record.district_id)}


def _apply_scheme(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 500)
        record.status = _simple_status(data, True, CONTENT_STATUSES)
        record.translation_status = _choice(
            data.get("translation_status"), TRANSLATION_STATUSES,
            "Translation status", default="pending", allow_none=True,
        )
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 500)
        status = _simple_status(data, False, CONTENT_STATUSES)
        if status:
            record.status = status
        if "translation_status" in data:
            record.translation_status = _choice(
                data.get("translation_status"), TRANSLATION_STATUSES,
                "Translation status", allow_none=True,
            )
    if "title_bn" in data:
        record.title_bn = _text(data.get("title_bn"), 500)
    for field in ("summary", "eligibility", "benefits", "documents"):
        if field in data:
            setattr(record, field, _text(data.get(field)))
    if "official_url" in data:
        record.official_url = _url(data.get("official_url"), "Official URL")
    if creating or "district_slug" in data:
        record.district_id = _district(db, data.get("district_slug")).id if _text(data.get("district_slug")) else None
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.Scheme, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.Scheme, _normalise_slug(record.title, "scheme"))


def schemes_create(db, data):
    record = M.Scheme()
    _apply_scheme(db, record, data, creating=True)
    db.add(record)
    _commit(db)
    db.refresh(record)
    return schemes_get(db, record.id)


def schemes_update(db, record_id, data):
    record = _get(db, M.Scheme, record_id, "Scheme")
    _apply_scheme(db, record, data, creating=False)
    _commit(db)
    db.refresh(record)
    return schemes_get(db, record.id)


def schemes_delete(db, record_id):
    record = _get(db, M.Scheme, record_id, "Scheme")
    db.query(M.TranslationLog).filter_by(item_type="scheme", item_id=record.id).delete(synchronize_session=False)
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": record_id}


def events_list(db, q=None, status=None, district=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.EventItem)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            M.EventItem.title.ilike(like), M.EventItem.description.ilike(like),
            M.EventItem.venue.ilike(like), M.EventItem.slug.ilike(like),
        ))
    if status:
        query = query.filter(M.EventItem.status == status)
    if district:
        row = _district(db, district)
        if row:
            query = query.filter(M.EventItem.district_id == row.id)
    query = query.order_by(M.EventItem.starts_at.desc().nullslast(), M.EventItem.id.desc())
    districts = {d.id: d.slug for d in db.query(M.District).all()}
    return _list_response(
        query, page, limit,
        lambda rows: [{**ser(e), "district_slug": districts.get(e.district_id)} for e in rows],
    )


def events_get(db, record_id):
    record = _get(db, M.EventItem, record_id, "Event")
    return {**ser(record), "district_slug": dslug(db, record.district_id)}


def _apply_event(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 500)
        record.status = _simple_status(data, True, CONTENT_STATUSES)
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 500)
        status = _simple_status(data, False, CONTENT_STATUSES)
        if status:
            record.status = status
    if "description" in data:
        record.description = _text(data.get("description"))
    if "starts_at" in data:
        record.starts_at = _datetime(data.get("starts_at"), "Starts at")
    if "venue" in data:
        record.venue = _text(data.get("venue"), 300)
    if "source_url" in data:
        record.source_url = _url(data.get("source_url"), "Source URL")
    if creating or "district_slug" in data:
        record.district_id = _district(db, data.get("district_slug")).id if _text(data.get("district_slug")) else None
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.EventItem, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.EventItem, _normalise_slug(record.title, "event"))


def events_create(db, data):
    record = M.EventItem()
    _apply_event(db, record, data, creating=True)
    db.add(record)
    _commit(db)
    db.refresh(record)
    return events_get(db, record.id)


def events_update(db, record_id, data):
    record = _get(db, M.EventItem, record_id, "Event")
    _apply_event(db, record, data, creating=False)
    _commit(db)
    db.refresh(record)
    return events_get(db, record.id)


def events_delete(db, record_id):
    record = _get(db, M.EventItem, record_id, "Event")
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": record_id}


def tourism_list(db, q=None, status=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.TouristSpot)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(M.TouristSpot.title.ilike(like), M.TouristSpot.slug.ilike(like)))
    if status:
        query = query.filter(M.TouristSpot.status == status)
    query = query.order_by(M.TouristSpot.title.asc(), M.TouristSpot.id.asc())
    return _list_response(query, page, limit, lambda rows: [ser(t) for t in rows])


def tourism_get(db, record_id):
    return ser(_get(db, M.TouristSpot, record_id, "Tourist destination"))


def _apply_tourism(db, record, data, creating=False):
    if creating:
        record.title = _required_text(data.get("title"), "Title", 300)
        record.source_url = _url(data.get("source_url"), "Source URL", required=True)
        _unique(db, M.TouristSpot, "source_url", record.source_url)
        record.status = _simple_status(data, True, CONTENT_STATUSES, default="pending")
    else:
        if "title" in data:
            record.title = _required_text(data.get("title"), "Title", 300)
        if "source_url" in data:
            url = _url(data.get("source_url"), "Source URL", required=True)
            _unique(db, M.TouristSpot, "source_url", url, record.id)
            record.source_url = url
        status = _simple_status(data, False, CONTENT_STATUSES)
        if status:
            record.status = status
    if "slug" in data and data.get("slug") is not None:
        candidate = _normalise_slug(data.get("slug"), record.title)
        _unique(db, M.TouristSpot, "slug", candidate, None if creating else record.id)
        record.slug = candidate
    elif creating:
        record.slug = uniq_slug(db, M.TouristSpot, _normalise_slug(record.title, "destination"))


def tourism_create(db, data):
    record = M.TouristSpot()
    _apply_tourism(db, record, data, creating=True)
    db.add(record)
    _commit(db)
    db.refresh(record)
    return tourism_get(db, record.id)


def tourism_update(db, record_id, data):
    record = _get(db, M.TouristSpot, record_id, "Tourist destination")
    _apply_tourism(db, record, data, creating=False)
    _commit(db)
    db.refresh(record)
    return tourism_get(db, record.id)


def tourism_delete(db, record_id):
    record = _get(db, M.TouristSpot, record_id, "Tourist destination")
    db.delete(record)
    _commit(db)
    return {"ok": True, "id": record_id}


# ---------------------------------------------------------------------------
# Districts and categories
# ---------------------------------------------------------------------------
def districts_list(db):
    from .public import districts as public_districts
    return {"items": public_districts(db), "total": db.query(M.District).count()}


def districts_create(db, data):
    name = _required_text(data.get("name"), "Name", 200)
    _unique(db, M.District, "name", name)
    slug = _normalise_slug(data.get("slug") or name, "district")
    _unique(db, M.District, "slug", slug)
    district = M.District(
        name=name, slug=slug,
        name_bn=_text(data.get("name_bn"), 200),
        headquarters=_text(data.get("headquarters"), 200),
        description=_text(data.get("description")),
        official_website=_url(data.get("official_website"), "Official website"),
    )
    db.add(district)
    _commit(db)
    db.refresh(district)
    return ser(district)


def districts_get(db, district_id):
    district = _get(db, M.District, district_id, "District")
    return ser(district)


def districts_update(db, district_id, data):
    district = _get(db, M.District, district_id, "District")
    if "name" in data:
        name = _required_text(data.get("name"), "Name", 200)
        _unique(db, M.District, "name", name, district.id)
        district.name = name
    if "slug" in data:
        slug = _normalise_slug(data.get("slug"), district.name)
        _unique(db, M.District, "slug", slug, district.id)
        district.slug = slug
    if "name_bn" in data:
        district.name_bn = _text(data.get("name_bn"), 200)
    if "headquarters" in data:
        district.headquarters = _text(data.get("headquarters"), 200)
    if "description" in data:
        district.description = _text(data.get("description"))
    if "official_website" in data:
        district.official_website = _url(data.get("official_website"), "Official website")
    _commit(db)
    db.refresh(district)
    return ser(district)


def districts_delete(db, district_id):
    district = _get(db, M.District, district_id, "District")
    checks = [
        (M.News, M.News.district_id), (M.Job, M.Job.district_id), (M.Ad, M.Ad.district_id),
        (M.Education, M.Education.district_id), (M.Scheme, M.Scheme.district_id),
        (M.EventItem, M.EventItem.district_id), (M.NewsDistrict, M.NewsDistrict.district_id),
        (M.JobDistrict, M.JobDistrict.district_id), (M.DistrictBoundary, M.DistrictBoundary.district_id),
        (M.User, M.User.district_id),
    ]
    if any(db.query(model).filter(column == district.id).first() for model, column in checks):
        raise HTTPException(409, "This district is referenced by existing records and cannot be deleted")
    db.delete(district)
    _commit(db)
    return {"ok": True, "id": district_id}


def categories_list(db, kind=None, q=None, page=1, limit=100):
    page, limit = _page(page, limit)
    query = db.query(M.Category)
    if kind:
        query = query.filter(M.Category.kind == kind)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(M.Category.name.ilike(like), M.Category.slug.ilike(like)))
    query = query.order_by(M.Category.kind.asc(), M.Category.name.asc())
    return _list_response(query, page, limit, lambda rows: [ser(c) for c in rows])


def categories_create(db, data):
    kind = _required_text(data.get("kind"), "Kind", 60)
    name = _required_text(data.get("name"), "Name", 200)
    slug = _normalise_slug(data.get("slug") or name, "category")
    if db.query(M.Category).filter_by(kind=kind, slug=slug).first():
        raise HTTPException(409, "A category with this slug already exists for this kind")
    category = M.Category(kind=kind, name=name, name_bn=_text(data.get("name_bn"), 200), slug=slug)
    db.add(category)
    _commit(db)
    db.refresh(category)
    return ser(category)


def categories_get(db, category_id):
    return ser(_get(db, M.Category, category_id, "Category"))


def categories_update(db, category_id, data):
    category = _get(db, M.Category, category_id, "Category")
    if "kind" in data:
        category.kind = _required_text(data.get("kind"), "Kind", 60)
    if "name" in data:
        category.name = _required_text(data.get("name"), "Name", 200)
    if "name_bn" in data:
        category.name_bn = _text(data.get("name_bn"), 200)
    if "slug" in data:
        category.slug = _normalise_slug(data.get("slug"), category.name)
    duplicate = (
        db.query(M.Category)
        .filter(M.Category.kind == category.kind, M.Category.slug == category.slug, M.Category.id != category.id)
        .first()
    )
    if duplicate:
        raise HTTPException(409, "A category with this slug already exists for this kind")
    _commit(db)
    db.refresh(category)
    return ser(category)


def categories_delete(db, category_id):
    category = _get(db, M.Category, category_id, "Category")
    db.delete(category)
    _commit(db)
    return {"ok": True, "id": category_id}


# ---------------------------------------------------------------------------
# Sources
# ---------------------------------------------------------------------------
def source_update(db, source_id, data):
    source = _get(db, M.Source, source_id, "Source")
    if "name" in data:
        source.name = _required_text(data.get("name"), "Name", 300)
    if "url" in data:
        url = _url(data.get("url"), "URL", required=True)
        if not safe_public_url(url):
            raise HTTPException(400, "URL must be a public http(s) source (SSRF guard)")
        source.url = url
    if "kind" in data:
        source.kind = _choice(data.get("kind"), SOURCE_KINDS, "Kind")
    if "method" in data:
        source.method = _choice(data.get("method"), SOURCE_METHODS, "Method")
    if "trust" in data:
        source.trust = _int(data.get("trust"), "Trust", 50, 0, 100)
    if "enabled" in data:
        source.enabled = _bool(data.get("enabled"), True)
    if "interval_minutes" in data:
        source.interval_minutes = _int(data.get("interval_minutes"), "Interval", 60, 30, 10080)
    if "notes" in data:
        source.notes = _text(data.get("notes"))
    _commit(db)
    db.refresh(source)
    return ser(source)


def source_delete(db, source_id):
    source = _get(db, M.Source, source_id, "Source")
    if db.get(I.SourceConfig, source.id):
        raise HTTPException(409, "This source is registered in the ingestion pipeline. Disable it instead of deleting it.")
    referenced = (
        db.query(M.News).filter_by(source_id=source.id).first()
        or db.query(M.Job).filter_by(source_id=source.id).first()
    )
    if referenced:
        raise HTTPException(409, "This source is referenced by collected records and cannot be deleted")
    db.query(M.SourceRun).filter_by(source_id=source.id).delete(synchronize_session=False)
    db.delete(source)
    _commit(db)
    return {"ok": True, "id": source_id}


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------
def _user_serialise(user):
    data = ser(user)
    data.pop("password_hash", None)
    return data


def users_list(db, q=None, role=None, page=1, limit=25):
    page, limit = _page(page, limit)
    query = db.query(M.User)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(M.User.email.ilike(like), M.User.name.ilike(like)))
    if role:
        query = query.filter(M.User.role == role)
    query = query.order_by(M.User.created_at.desc().nullslast(), M.User.id.desc())
    return _list_response(query, page, limit, lambda rows: [_user_serialise(u) for u in rows])


def user_get(db, user_id):
    return _user_serialise(_get(db, M.User, user_id, "User"))


def user_update(db, user_id, data, current_admin):
    user = _get(db, M.User, user_id, "User")
    if "role" in data:
        role = _choice(data.get("role"), USER_ROLES, "Role")
        if user.role == "admin" and role != "admin":
            if user.id == getattr(current_admin, "id", None):
                raise HTTPException(400, "You cannot remove your own admin access")
            admins = db.query(M.User).filter_by(role="admin").count()
            if admins <= 1:
                raise HTTPException(400, "At least one admin account must remain")
        user.role = role
    if "name" in data:
        user.name = _text(data.get("name"), 120)
    if "lang" in data:
        lang = _text(data.get("lang"), 8)
        if lang and lang not in ("en", "bn"):
            raise HTTPException(400, "Language must be en or bn")
        user.lang = lang or "en"
    _commit(db)
    db.refresh(user)
    return _user_serialise(user)


def user_delete(db, user_id, current_admin):
    user = _get(db, M.User, user_id, "User")
    if user.id == getattr(current_admin, "id", None):
        raise HTTPException(400, "You cannot delete your own account from the admin panel")
    if user.role == "admin" and db.query(M.User).filter_by(role="admin").count() <= 1:
        raise HTTPException(400, "At least one admin account must remain")
    db.query(M.Bookmark).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(M.PasswordResetToken).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(M.AiMessage).filter(
        M.AiMessage.conversation_id.in_(db.query(M.AiConversation.id).filter_by(user_id=user.id))
    ).delete(synchronize_session=False)
    db.query(M.AiConversation).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(M.Notification).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(M.NotificationSub).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(M.ExternalIdentity).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(M.AuthAttempt).filter_by(link_user_id=user.id).delete(synchronize_session=False)
    db.query(M.GoogleAuthAttempt).filter_by(link_user_id=user.id).delete(synchronize_session=False)
    db.query(M.FacebookAuthAttempt).filter_by(link_user_id=user.id).delete(synchronize_session=False)
    for advertiser in db.query(M.Advertiser).filter_by(user_id=user.id).all():
        advertiser.user_id = None
    db.query(M.NotificationSub).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.delete(user)
    _commit(db)
    return {"ok": True, "id": user_id}


# ---------------------------------------------------------------------------
# Logs
# ---------------------------------------------------------------------------
def logs_list(db, q=None, kind=None, page=1, limit=50):
    page, limit = _page(page, limit)
    query = db.query(M.Log)
    if kind:
        query = query.filter(M.Log.kind == kind)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(M.Log.message.ilike(like), M.Log.kind.ilike(like)))
    query = query.order_by(M.Log.created_at.desc(), M.Log.id.desc())
    return _list_response(query, page, limit, lambda rows: [ser(row) for row in rows])
