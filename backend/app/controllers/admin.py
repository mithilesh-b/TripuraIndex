"""Administration, moderation, SEO reporting and expiry jobs."""
import datetime
import os

from fastapi import HTTPException
from sqlalchemy import case, func, or_
from bs4 import BeautifulSoup

from .. import models as M
from ..ingestion import models as I
from ..ingestion.fetcher import Fetcher
from ..utils.cache import cache
from ..utils.collectors import (
    materialize_calendar, safe_public_url, slugify, sync_calendar_all,
    translate_pending, translation_coverage, uniq_slug,
)
from ..utils.helpers import published_notices, ser
from ..utils.job_categories import JOB_CATEGORIES, notice_type
from ..utils.news_images import (
    IMAGE_PERMISSION_FAILED, IMAGE_PERMISSION_NOT_REQUESTED, IMAGE_PERMISSION_STORED,
    IMAGE_STATUS_FAILED, IMAGE_STATUS_STORED, IMAGE_STATUS_UNAVAILABLE,
    extract_article_image, fetch_validated_image, store_news_image,
)


def overview(db):
    return {
        "news": db.query(M.News).count(),
        "pending_news": db.query(M.News).filter_by(status="pending").count(),
        "jobs": db.query(M.Job).count(),
        "pending_jobs": db.query(M.Job).filter_by(status="pending").count(),
        "ads_pending": db.query(M.Ad).filter_by(status="pending").count(),
        "ads_active": db.query(M.Ad).filter_by(status="approved").count(),
        "calendar_events": db.query(M.RecruitmentEvent).count(),
        "translation_coverage": translation_coverage(db),
        "sources": [ser(s) for s in db.query(M.Source).all()],
        "logs": [ser(l) for l in db.query(M.Log).order_by(M.Log.created_at.desc()).limit(20)],
    }


def sources_list(db):
    return [ser(s) for s in db.query(M.Source).all()]


def source_add(db, p):
    if not safe_public_url(p.get("url", "")):
        raise HTTPException(400, "URL must be a public http(s) source (SSRF guard)")
    s = M.Source(
        name=p.get("name"), url=p.get("url"), kind=p.get("kind", "news"),
        method=p.get("method", "rss"), trust=int(p.get("trust", 50)),
        enabled=bool(p.get("enabled", True)),
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return ser(s)


def source_toggle(db, sid):
    s = db.get(M.Source, sid)
    if not s:
        raise HTTPException(404)
    s.enabled = not s.enabled
    db.commit()
    return ser(s)


def dispatch_ingestion(background_tasks, ingestion, inngest_integration):
    if inngest_integration.client is not None:
        try:
            return inngest_integration.publish_pending()
        except Exception:
            return {"mode": "outbox_pending", "published": 0}
    if os.getenv("INGESTION_LOCAL_WORKER", "false").lower() == "true":
        background_tasks.add_task(ingestion.run_pending, 100, 2)
        return {"mode": "local_background"}
    from ..utils.runtime import scheduler_enabled
    return {
        "mode": "local_scheduler" if scheduler_enabled() else "waiting_for_configuration"
    }


def collect_one(db, sid, background_tasks, ingestion, inngest_integration):
    s = db.get(M.Source, sid)
    if not s:
        raise HTTPException(404)
    try:
        ingestion.register_source(sid)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    ids = ingestion.enqueue_due(source_ids=[sid], force=True)
    return {
        "queued": len(ids), "task_ids": ids,
        **dispatch_ingestion(background_tasks, ingestion, inngest_integration),
    }


def collect_all(background_tasks, ingestion, inngest_integration):
    ids = ingestion.enqueue_due(force=True)
    return {
        "queued": len(ids), "task_ids": ids,
        **dispatch_ingestion(background_tasks, ingestion, inngest_integration),
    }


def translate_ep(db):
    return translate_pending(db, int(50))


def trans_cov(db):
    return translation_coverage(db)


def sync_cal(db):
    return sync_calendar_all(db)


def _allowed_hosts_for_news(db, record):
    from urllib.parse import urlsplit
    hosts = []
    for value in (record.source_url,):
        host = (urlsplit(value or "").hostname or "").lower().rstrip(".")
        if host:
            domain = host.removeprefix("www.")
            hosts.extend([host, domain, "www." + domain, "*." + domain])
    if record.source_id:
        source = db.get(M.Source, record.source_id)
        config = db.get(I.SourceConfig, record.source_id)
        if source and source.url:
            host = (urlsplit(source.url).hostname or "").lower().rstrip(".").removeprefix("www.")
            if host:
                hosts.extend([host, "www." + host, "*." + host])
        if config and isinstance(config.settings, dict):
            hosts.extend(config.settings.get("extra_hosts") or [])
    return list(dict.fromkeys(host for host in hosts if host))


def backfill_images(db, limit=20):
    """Fetch featured publisher images for published stories and store validated bytes."""
    limit = max(1, min(int(limit or 20), 100))
    query = db.query(M.News).outerjoin(
        M.NewsImage, M.NewsImage.news_id == M.News.id,
    ).filter(
        M.News.status == "published",
        M.NewsImage.news_id == None,
        or_(M.News.image_status == None, M.News.image_status == "missing"),
    )
    priority = case((M.News.publisher.ilike("%jagaran%"), 0), else_=1)
    targets = query.order_by(
        priority,
        func.coalesce(M.News.published_at, M.News.created_at).desc(),
        M.News.id.desc(),
    ).limit(limit).all()
    stats = {"processed": 0, "stored": 0, "failed": 0, "skipped": 0}
    for record in targets:
        stats["processed"] += 1
        fetcher = Fetcher(_allowed_hosts_for_news(db, record))
        try:
            image_url = record.image_url
            if not image_url:
                response = None
                try:
                    response = fetcher.get(record.source_url)
                except Exception:
                    response = None
                if response is None or response.status not in (200, 404, 410):
                    record.image_status = IMAGE_STATUS_FAILED
                    record.image_permission_status = IMAGE_PERMISSION_FAILED
                    db.commit()
                    stats["failed"] += 1
                    continue
                if response.status in (404, 410):
                    record.image_status = IMAGE_STATUS_UNAVAILABLE
                    record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED
                    db.commit()
                    stats["skipped"] += 1
                    continue
                soup = BeautifulSoup(response.body, "html.parser")
                meta = extract_article_image(soup, response.url)
                if not meta:
                    record.image_status = IMAGE_STATUS_UNAVAILABLE
                    record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED
                    db.commit()
                    stats["skipped"] += 1
                    continue
                image_url = meta["image_url"]
                record.image_url = image_url
                record.image_source = meta.get("image_source")
                record.image_alt_text = meta.get("image_alt_text") or record.title
                record.image_credit = record.image_credit or record.publisher or "Publisher"
            elif not record.image_credit:
                record.image_credit = record.publisher or "Publisher"
            image = fetch_validated_image(fetcher, image_url)
            if image:
                store_news_image(db, record, {**image, "source_url": image_url})
                record.image_status = IMAGE_STATUS_STORED
                record.image_permission_status = IMAGE_PERMISSION_STORED
                db.commit()
                stats["stored"] += 1
            else:
                record.image_status = IMAGE_STATUS_FAILED
                record.image_permission_status = IMAGE_PERMISSION_FAILED
                db.commit()
                stats["failed"] += 1
        except Exception:
            db.rollback()
            stats["failed"] += 1
        finally:
            fetcher.close()
    stats["remaining"] = db.query(M.News).outerjoin(
        M.NewsImage, M.NewsImage.news_id == M.News.id,
    ).filter(
        M.News.status == "published",
        M.NewsImage.news_id == None,
        or_(M.News.image_status == None, M.News.image_status == "missing"),
    ).count()
    return stats


def moderation(db):
    return {
        "news": [ser(n) for n in db.query(M.News).filter(M.News.status == "pending").limit(50).all()],
        "jobs": [ser(j) for j in db.query(M.Job).filter(M.Job.status == "pending").limit(50).all()],
        "ads": [ser(a) for a in db.query(M.Ad).filter(M.Ad.status == "pending").all()],
    }


def moderate(db, p):
    kind = p.get("kind")
    slug = p.get("slug")
    action = p.get("action")
    model = {"news": M.News, "jobs": M.Job, "ads": M.Ad}.get(kind)
    if not model:
        raise HTTPException(400)
    obj = db.query(model).filter_by(slug=slug).first()
    if not obj:
        raise HTTPException(404)
    if kind == "ads":
        obj.status = "approved" if action == "approve" else "rejected"
    else:
        obj.status = "published" if action == "approve" else ("rejected" if action == "reject" else obj.status)
    db.commit()
    return ser(obj)


def manual(db, p):
    kind = p.get("kind")
    if kind == "news":
        district = db.query(M.District).filter_by(slug=p.get("district_slug")).first() if p.get("district_slug") else None
        n = M.News(
            slug=uniq_slug(db, M.News, slugify(p.get("title", "news"))),
            title=p.get("title"), title_bn=p.get("title_bn"), summary=p.get("summary"),
            summary_bn=p.get("summary_bn"), source_url=p.get("source_url"),
            publisher=p.get("publisher"), category=p.get("category"),
            district_id=district.id if district else None,
            status=p.get("status", "pending"), confidence=float(p.get("confidence", 0.9)),
        )
        db.add(n)
        db.commit()
        return ser(n)
    if kind == "job":
        category = p.get("job_category")
        if category and category not in JOB_CATEGORIES:
            raise HTTPException(400, "Unknown recruitment category")
        evidence = dict(p.get("evidence") or {})
        if category:
            evidence["job_category"] = category
        j = M.Job(
            slug=uniq_slug(db, M.Job, slugify(p.get("title", "job"))),
            title=p.get("title"), organization=p.get("organization"),
            job_type=p.get("job_type", "government"), qualification=p.get("qualification"),
            vacancies=p.get("vacancies"), apply_url=p.get("apply_url"),
            notification_url=p.get("notification_url"), source_url=p.get("source_url"),
            status=p.get("status", "pending"),
            deadline=datetime.date.fromisoformat(p["deadline"]) if p.get("deadline") else None,
            application_start=datetime.date.fromisoformat(p["application_start"]) if p.get("application_start") else None,
        )
        j.evidence = evidence
        db.add(j)
        db.flush()
        materialize_calendar(db, j)
        db.commit()
        return ser(j)
    if kind == "education":
        e = M.Education(
            slug=uniq_slug(db, M.Education, slugify(p.get("title", "education"))),
            title=p.get("title"), summary=p.get("summary"), organization=p.get("organization"),
            source_url=p.get("source_url"), status=p.get("status", "published"),
        )
        db.add(e)
        db.commit()
        return ser(e)
    if kind == "scheme":
        s = M.Scheme(
            slug=uniq_slug(db, M.Scheme, slugify(p.get("title", "scheme"))),
            title=p.get("title"), summary=p.get("summary"), eligibility=p.get("eligibility"),
            benefits=p.get("benefits"), documents=p.get("documents"),
            official_url=p.get("official_url"), status=p.get("status", "published"),
        )
        db.add(s)
        db.commit()
        return ser(s)
    raise HTTPException(400, "kind news|job|education|scheme")


def seo_audit(db):
    issues = []
    for n in db.query(M.News).filter_by(status="published").all():
        if not n.source_id and not n.summary:
            issues.append({"type": "news", "slug": n.slug, "issue": "Missing summary/meta description"})
    for j in db.query(M.Job).filter_by(status="published").all():
        if not j.apply_url and not j.notification_url:
            issues.append({"type": "job", "slug": j.slug, "issue": "Missing official application link"})
        if j.deadline and j.deadline < datetime.date.today() and j.status == "published":
            issues.append({"type": "job", "slug": j.slug, "issue": "Expired job still published"})
    report = {
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "issues": issues,
        "checked": {"news": db.query(M.News).count(), "jobs": db.query(M.Job).count()},
        "translation_coverage": translation_coverage(db),
    }
    db.add(M.Log(kind="seo_audit", message=f"{len(issues)} issues", meta={"count": len(issues)}))
    db.commit()
    return report


def sitemap_data(db):
    cached = cache.get_json("public-sitemap-v2") if cache.configured else None
    if cached is not None:
        return cached
    result = {
        "news": [slug for slug, in db.query(M.News.slug).filter(M.News.status == "published").order_by(M.News.slug)],
        "jobs": [slug for slug, in published_notices(db).with_entities(M.Job.slug).order_by(M.Job.slug)],
        "ads": [
            slug for slug, in db.query(M.Ad.slug).filter(
                M.Ad.status == "approved",
                or_(M.Ad.valid_to == None, M.Ad.valid_to >= datetime.date.today()),
            ).order_by(M.Ad.slug)
        ],
        "districts": [slug for slug, in db.query(M.District.slug).order_by(M.District.slug)],
    }
    if cache.configured:
        cache.set_json("public-sitemap-v2", result, ttl=60)
    return result


def original_news_for_sitemap(db):
    now = datetime.datetime.now(datetime.timezone.utc)
    articles = db.query(
        M.News.slug, M.News.title, M.News.summary, M.News.publisher,
        M.News.language, M.News.source_url, M.News.published_at,
    ).filter(
        M.News.status == "published", M.News.source_id == None,
        func.lower(func.trim(M.News.publisher)) == "tripura index",
        M.News.summary != None, M.News.published_at >= now - datetime.timedelta(days=2),
        M.News.published_at <= now,
    ).order_by(M.News.published_at.desc(), M.News.slug).limit(1000).all()
    return {"items": [dict(article._mapping) for article in articles]}


def expire_jobs_db(db):
    today = datetime.date.today()
    ids = [
        j.id for j in db.query(M.Job).filter(M.Job.deadline < today, M.Job.status == "published").all()
        if notice_type(j) == "recruitment"
    ]
    n = db.query(M.Job).filter(M.Job.id.in_(ids)).update({"status": "expired"}) if ids else 0
    db.commit()
    return {"expired": n}
