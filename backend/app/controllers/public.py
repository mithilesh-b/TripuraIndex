"""Business logic for public read APIs."""
import collections
import datetime

from fastapi import HTTPException
from sqlalchemy import func, or_, select

from .. import models as M
from ..utils.cache import cache
from ..utils.helpers import (
    district_ids_for, dslug, in_district, job_status, job_summary,
    published_notices, ser,
)
from ..utils.job_categories import (
    JOB_CATEGORIES, category_statistics, is_active, job_categories, notice_type,
)
from ..utils.news_sections import NEWS_SECTIONS


def health(db):
    return {
        "ok": True,
        "service": "tripura-index",
        "version": "2.0.0",
        "time": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "counts": {
            "news": db.query(M.News).count(),
            "jobs": db.query(M.Job).count(),
            "ads": db.query(M.Ad).count(),
            "districts": db.query(M.District).count(),
        },
    }


def districts(db):
    def counts(model, junction, foreign_key):
        links = select(model.district_id.label('district_id'), model.id.label('item_id')).where(
            model.status == 'published', model.district_id != None
        ).union(
            select(junction.district_id, getattr(junction, foreign_key))
            .join(model, getattr(junction, foreign_key) == model.id)
            .where(model.status == 'published')
        ).subquery()
        return dict(db.query(links.c.district_id, func.count()).group_by(links.c.district_id).all())

    news = counts(M.News, M.NewsDistrict, 'news_id')
    jobs = counts(M.Job, M.JobDistrict, 'job_id')
    ads = dict(db.query(M.Ad.district_id, func.count()).filter_by(status='approved').group_by(M.Ad.district_id).all())
    return [
        {**ser(d), 'news_count': news.get(d.id, 0), 'jobs_count': jobs.get(d.id, 0), 'ads_count': ads.get(d.id, 0)}
        for d in db.query(M.District).all()
    ]


def boundaries(db):
    feats = []
    for b in db.query(M.DistrictBoundary).all():
        d = db.get(M.District, b.district_id)
        f = dict(b.geojson)
        f.setdefault("properties", {})
        f["properties"].update({
            "slug": d.slug if d else None,
            "name": d.name if d else None,
            "name_bn": d.name_bn if d else None,
            "centroid_lat": b.centroid_lat,
            "centroid_lon": b.centroid_lon,
        })
        feats.append(f)
    return {
        "type": "FeatureCollection",
        "attribution": "Boundaries: github.com/udit-001/india-maps-data (india.geojson, Census/LGD-derived), names normalized to current 8 Tripura districts.",
        "features": feats,
    }


def district_dashboard(db, slug, category=None, type=None, date_from=None, date_to=None):
    d = db.query(M.District).filter_by(slug=slug).first()
    if not d:
        raise HTTPException(404, "District not found")

    def datefilter(q, col):
        if date_from:
            try:
                q = q.filter(col >= datetime.datetime.fromisoformat(date_from))
            except Exception:
                pass
        if date_to:
            try:
                q = q.filter(col <= datetime.datetime.fromisoformat(date_to))
            except Exception:
                pass
        return q

    nq = datefilter(
        db.query(M.News).filter(M.News.status == "published", in_district(db, "news", M.News, slug)),
        M.News.published_at,
    )
    if category:
        nq = nq.filter(M.News.category == category)
    jq = db.query(M.Job).filter(M.Job.status == "published", in_district(db, "jobs", M.Job, slug))
    if type:
        jq = jq.filter(M.Job.job_type == type)
    news = nq.order_by(M.News.published_at.desc().nullslast()).limit(12).all()
    jobs = jq.order_by(M.Job.deadline.asc().nullslast()).limit(12).all()
    edu = db.query(M.Education).filter_by(status="published").filter(
        or_(M.Education.district_id == d.id, M.Education.district_id == None)
    ).limit(8).all()
    schemes = db.query(M.Scheme).filter_by(status="published").filter(
        or_(M.Scheme.district_id == d.id, M.Scheme.district_id == None)
    ).limit(8).all()
    ads = db.query(M.Ad).filter_by(status="approved", district_id=d.id).limit(6).all()
    evs = db.query(M.EventItem).filter_by(status="published", district_id=d.id).limit(6).all()
    upcoming = db.query(M.Job).filter(
        M.Job.status == "published",
        in_district(db, "jobs", M.Job, slug),
        M.Job.deadline >= datetime.date.today(),
    ).count()
    bnd = db.query(M.DistrictBoundary).filter_by(district_id=d.id).first()
    return {
        "district": ser(d),
        "centroid": {"lat": bnd.centroid_lat, "lon": bnd.centroid_lon} if bnd else None,
        "stats": {
            "news": db.query(M.News).filter(M.News.status == "published", in_district(db, "news", M.News, slug)).count(),
            "active_jobs": db.query(M.Job).filter(M.Job.status == "published", in_district(db, "jobs", M.Job, slug)).count(),
            "upcoming_deadlines": upcoming,
            "announcements": len(edu) + len(schemes),
            "active_promotions": len(ads),
        },
        "news": [{**n, "district_slug": slug} for n in _serialise_news(db, news)],
        "jobs": [{**ser(j), "district_slug": slug, "computed_status": job_status(j)} for j in jobs],
        "education": [ser(e) for e in edu],
        "schemes": [ser(s) for s in schemes],
        "advertisements": [{**ser(a), "district_slug": slug} for a in ads],
        "events": [ser(e) for e in evs],
        "updated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }


def map_explore(db):
    layers = {"districts": [], "news": [], "jobs": [], "advertisements": [], "events": []}
    for d in db.query(M.District).all():
        b = db.query(M.DistrictBoundary).filter_by(district_id=d.id).first()
        if not b:
            continue
        layers["districts"].append({
            "slug": d.slug, "name": d.name, "name_bn": d.name_bn,
            "lat": b.centroid_lat, "lon": b.centroid_lon,
            "news": db.query(M.News).filter(M.News.status == "published", in_district(db, "news", M.News, d.slug)).count(),
            "jobs": db.query(M.Job).filter(M.Job.status == "published", in_district(db, "jobs", M.Job, d.slug)).count(),
            "ads": db.query(M.Ad).filter_by(district_id=d.id, status="approved").count(),
        })
        for n in db.query(M.News).filter(M.News.status == "published", in_district(db, "news", M.News, d.slug)).order_by(M.News.published_at.desc().nullslast()).limit(3).all():
            layers["news"].append({**ser(n), "lat": b.centroid_lat, "lon": b.centroid_lon, "district_slug": d.slug})
        for j in db.query(M.Job).filter(M.Job.status == "published", in_district(db, "jobs", M.Job, d.slug)).order_by(M.Job.deadline.asc().nullslast()).limit(3).all():
            layers["jobs"].append({**ser(j), "lat": b.centroid_lat, "lon": b.centroid_lon, "district_slug": d.slug, "computed_status": job_status(j)})
        for a in db.query(M.Ad).filter_by(status="approved", district_id=d.id).limit(2).all():
            layers["advertisements"].append({**ser(a), "lat": b.centroid_lat, "lon": b.centroid_lon, "district_slug": d.slug})
        for e in db.query(M.EventItem).filter_by(status="published", district_id=d.id).limit(2).all():
            layers["events"].append({**ser(e), "lat": b.centroid_lat, "lon": b.centroid_lon, "district_slug": d.slug})
    layers["note"] = "Markers are placed at district-boundary centroids derived from the verified GeoJSON (no invented point coordinates)."
    return layers


def categories(db, kind=None):
    q = db.query(M.Category)
    if kind:
        q = q.filter_by(kind=kind)
    return [ser(c) for c in q.all()]


def _serialise_news(db, items):
    items = list(items)
    ids = [n.id for n in items]
    stored = set()
    if ids:
        stored = {news_id for (news_id,) in db.query(M.NewsImage.news_id).filter(
            M.NewsImage.news_id.in_(ids)
        ).all()}
    slugs = {d.id: d.slug for d in db.query(M.District).all()}
    return [{
        **ser(n),
        "district_slug": slugs.get(n.district_id),
        "has_stored_image": n.id in stored,
        "image_local_url": f"/api/news/{n.slug}/image" if n.id in stored else None,
    } for n in items]


def news_list(db, q=None, district=None, category=None, skip=0, limit=20, section=None):
    query = db.query(M.News).filter(M.News.status == "published")
    if category:
        query = query.filter(M.News.category == category)
    if section:
        slug = str(section).strip().lower()
        if slug not in NEWS_SECTIONS:
            raise HTTPException(400, "Unknown news section")
        if slug == "top":
            query = query.filter(or_(M.News.is_top == True, M.News.section == "top"))  # noqa: E712
        else:
            query = query.filter(M.News.section == slug)
    if district:
        f = in_district(db, "news", M.News, district)
        if f is not None:
            query = query.filter(f)
    if q:
        query = query.filter(or_(
            M.News.title.ilike(f"%{q}%"), M.News.title_bn.ilike(f"%{q}%"), M.News.summary.ilike(f"%{q}%")
        ))
    items = query.order_by(
        func.coalesce(M.News.published_at, M.News.created_at).desc(),
        M.News.created_at.desc(), M.News.id.desc(),
    ).offset(skip).limit(limit).all()
    return {
        "items": _serialise_news(db, items),
        "total": query.count(),
    }


def news_one(db, slug):
    n = db.query(M.News).filter_by(slug=slug, status="published").first()
    if not n:
        raise HTTPException(404, "News not found")
    related_filters = [M.News.category == n.category, M.News.district_id == n.district_id]
    if n.section:
        related_filters.append(M.News.section == n.section)
    rel = db.query(M.News).filter(
        M.News.id != n.id, M.News.status == "published",
        or_(*related_filters),
    ).limit(6).all()
    serialised = _serialise_news(db, [n, *rel])
    return {
        **serialised[0],
        "district_slugs": sorted({dslug(db, x) for x in district_ids_for(db, "news", n) if x}),
        "related": serialised[1:],
    }


def news_image(db, slug):
    row = db.query(
        M.NewsImage.content_type, M.NewsImage.data, M.NewsImage.sha256,
    ).join(M.News, M.News.id == M.NewsImage.news_id).filter(
        M.News.slug == slug, M.News.status == "published",
    ).first()
    if not row:
        return None
    return bytes(row.data), row.content_type, row.sha256


def recruitment_categories(db):
    cached = cache.get_json('job-category-counts-v2') if cache.configured else None
    if cached is not None and 'totals' in cached:
        return cached
    counts, totals = category_statistics(published_notices(db).all())
    counts["education"] = db.query(M.Education).filter(M.Education.status == "published").count()
    totals["education"] = counts["education"]
    result = {"counts": counts, "totals": totals}
    if cache.configured:
        cache.set_json('job-category-counts-v2', result, ttl=60)
    return result


def jobs(db, type=None, district=None, q=None, qualification=None, category=None, active=False, closing=False, skip=0, limit=20):
    if category == "tripura-private":
        category = "private"
    if category and category not in JOB_CATEGORIES:
        raise HTTPException(400, "Unknown recruitment category")
    if skip < 0 or limit < 1 or limit > 200:
        raise HTTPException(400, "Use skip >= 0 and limit between 1 and 200")
    query = published_notices(db)
    if type and type != "all":
        query = query.filter(M.Job.job_type == type)
    if qualification:
        query = query.filter(M.Job.qualification.ilike(f"%{qualification}%"))
    if district:
        f = in_district(db, "jobs", M.Job, district)
        if f is None:
            return {"items": [], "total": 0}
        query = query.filter(f)
    if q:
        query = query.filter(or_(
            M.Job.title.ilike(f"%{q}%"), M.Job.title_bn.ilike(f"%{q}%"),
            M.Job.organization.ilike(f"%{q}%"), M.Job.location.ilike(f"%{q}%"),
        ))
    query = query.order_by(M.Job.created_at.desc(), M.Job.id.desc())
    if category or active or closing:
        today = datetime.date.today()
        records = [
            j for j in query.all()
            if (not category or category in job_categories(j))
            and (not (active or closing) or is_active(j, today))
            and (not closing or j.deadline <= today + datetime.timedelta(days=7))
        ]
        items = records[skip:skip + limit]
        total = len(records)
    else:
        total = query.count()
        items = query.offset(skip).limit(limit).all()
    slugs = {d.id: d.slug for d in db.query(M.District).all()}
    return {"items": [job_summary(db, j, slugs) for j in items], "total": total}


def job_one(db, slug):
    j = db.query(M.Job).filter(M.Job.slug == slug, M.Job.status.in_(["published", "expired"])).first()
    if not j:
        raise HTTPException(404, "Job not found")
    docs = db.query(M.OfficialDocument).filter_by(job_id=j.id).all()
    ups = db.query(M.JobUpdate).filter_by(job_id=j.id).order_by(M.JobUpdate.created_at.desc()).all()
    evs = db.query(M.RecruitmentEvent).filter_by(job_id=j.id).all()
    return {
        **job_summary(db, j),
        "district_slugs": sorted({dslug(db, x) for x in district_ids_for(db, "jobs", j) if x}),
        "updates": [ser(u) for u in ups],
        "documents": [ser(x) for x in docs],
        "calendar_events": [ser(e) for e in evs],
    }


def recruitment_calendar(month=None, from_date=None, to_date=None, type=None, org=None, district=None, qualification=None, q=None, db=None):
    # Opening/closing dates come directly from current job fields. Ingestion,
    # manual writes and maintenance materialize history; a public GET never needs
    # to resynchronize every job or perform one remote query per record.
    jobs = db.query(M.Job).filter(M.Job.status.in_(["published", "expired"])).all()
    ids = [j.id for j in jobs]
    saved = collections.defaultdict(list)
    for event in db.query(M.RecruitmentEvent).filter(M.RecruitmentEvent.job_id.in_(ids)).order_by(M.RecruitmentEvent.created_at.desc()).all():
        saved[event.job_id].append(event)
    slugs = {d.id: d.slug for d in db.query(M.District).all()}
    linked = collections.defaultdict(set)
    if district:
        for link in db.query(M.JobDistrict).filter(M.JobDistrict.job_id.in_(ids)).all():
            linked[link.job_id].add(slugs.get(link.district_id))
    events = []
    seen = set()

    def add(job, kind, dt, prev=None):
        key = (job.id, kind, str(dt))
        if key in seen or not dt:
            return
        seen.add(key)
        events.append({
            "id": f"{job.id}:{kind}:{dt}", "job_id": job.id, "slug": job.slug, "kind": kind,
            "date": str(dt), "previous_date": str(prev) if prev else None,
            "title": job.title, "organization": job.organization, "job_type": job.job_type,
            "qualification": job.qualification, "vacancies": job.vacancies,
            "district_slug": slugs.get(job.district_id),
            "deadline": str(job.deadline) if job.deadline else None,
            "application_start": str(job.application_start) if job.application_start else None,
            "status": job_status(job), "apply_url": job.apply_url,
            "notification_url": job.notification_url,
            "verified_at": job.last_verified_at.isoformat() if job.last_verified_at else None,
        })

    for j in jobs:
        if notice_type(j) != "recruitment":
            continue
        if type and type != "all" and j.job_type != type:
            continue
        if org and org.lower() not in (j.organization or "").lower():
            continue
        if qualification and qualification.lower() not in (j.qualification or "").lower():
            continue
        if q and q.lower() not in ((j.title or "") + (j.organization or "")).lower():
            continue
        if district:
            if district not in linked[j.id] | {slugs.get(j.district_id)}:
                continue
        for kind, day in (("opening", j.application_start), ("closing", j.deadline)):
            previous = next((e.previous_date for e in saved[j.id] if e.kind == kind and e.event_date == day), None)
            add(j, kind, day, previous)
        for e in saved[j.id]:
            if e.kind in ("opening", "closing"):
                continue
            add(j, e.kind, e.event_date, e.previous_date)

    def inrange(ev):
        d = ev["date"]
        if month and not d.startswith(month):
            return False
        if from_date and d < from_date:
            return False
        if to_date and d > to_date:
            return False
        return True

    events = [e for e in events if inrange(e)]
    events.sort(key=lambda x: x["date"])
    return {
        "events": events,
        "total": len(events),
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }


def _advertisers_by_id(db, ads):
    ids = {a.advertiser_id for a in ads if a.advertiser_id}
    if not ids:
        return {}
    return {adv.id: adv for adv in db.query(M.Advertiser).filter(M.Advertiser.id.in_(ids)).all()}


def _public_ad(db, a, advertiser=None):
    return {
        **ser(a),
        "district_slug": dslug(db, a.district_id),
        "business_name": advertiser.business_name if advertiser else None,
        "website": advertiser.website if advertiser else None,
    }


def ads_list(db, category=None, district=None, placement=None, skip=0, limit=24):
    today = datetime.date.today()
    query = db.query(M.Ad).filter(M.Ad.status == "approved", or_(M.Ad.valid_to == None, M.Ad.valid_to >= today))
    if category:
        query = query.filter(M.Ad.category.ilike(f"%{category}%"))
    if placement:
        query = query.filter(M.Ad.placement == placement)
    if district:
        d = db.query(M.District).filter_by(slug=district).first()
        if d:
            query = query.filter(M.Ad.district_id == d.id)
    ads = query.order_by(M.Ad.created_at.desc()).offset(skip).limit(limit).all()
    advertisers = _advertisers_by_id(db, ads)
    return {
        "items": [_public_ad(db, a, advertisers.get(a.advertiser_id)) for a in ads],
        "total": query.count(),
    }


def ad_one(db, slug):
    a = db.query(M.Ad).filter_by(slug=slug, status="approved").first()
    if not a:
        raise HTTPException(404, "Advertisement not found")
    adv = db.get(M.Advertiser, a.advertiser_id) if a.advertiser_id else None
    return _public_ad(db, a, adv)


def ad_event(db, slug, payload):
    a = db.query(M.Ad).filter_by(slug=slug).first()
    if not a:
        raise HTTPException(404)
    kind = payload.get("kind", "click")
    if kind == "click":
        a.clicks = (a.clicks or 0) + 1
    elif kind == "impression":
        a.impressions = (a.impressions or 0) + 1
    elif kind == "enquiry":
        a.enquiries = (a.enquiries or 0) + 1
    db.add(M.AdEvent(ad_id=a.id, kind=kind))
    db.commit()
    return {"ok": True}


def education(db, district=None):
    q = db.query(M.Education).filter_by(status="published")
    if district:
        d = db.query(M.District).filter_by(slug=district).first()
        if d:
            q = q.filter(or_(M.Education.district_id == d.id, M.Education.district_id == None))
    return [ser(v) for v in q.all()]


def schemes(db):
    return [ser(v) for v in db.query(M.Scheme).filter_by(status="published").all()]


def events(db):
    return [ser(v) for v in db.query(M.EventItem).filter_by(status="published").all()]


def tourism_destinations(db):
    query = db.query(M.TouristSpot).filter_by(status="published")
    return {"items": [ser(place) for place in query.order_by(M.TouristSpot.title, M.TouristSpot.id).all()]}


def search(db, q="", type="all", district=None, skip=0, limit=30):
    if not q.strip():
        return {"items": [], "total": 0}
    results = []

    def add(typ, title, slug, desc, url):
        results.append({"type": typ, "title": title, "slug": slug, "description": desc, "url": url})

    like = f"%{q}%"
    if type in ("all", "news"):
        qq = db.query(M.News).filter(
            M.News.status == "published",
            or_(M.News.title.ilike(like), M.News.title_bn.ilike(like), M.News.summary.ilike(like)),
        )
        for n in qq.limit(10):
            add("news", n.title_bn or n.title, n.slug, n.summary, f"/news/{n.slug}")
    if type in ("all", "jobs"):
        for j in db.query(M.Job).filter(
            M.Job.status == "published",
            or_(M.Job.title.ilike(like), M.Job.title_bn.ilike(like), M.Job.organization.ilike(like)),
        ).limit(10):
            add("jobs", j.title, j.slug, f"{j.organization or ''} Deadline: {j.deadline or 'Not specified'}", f"/jobs/{j.slug}")
    if type in ("all", "education"):
        for e in db.query(M.Education).filter(M.Education.status == "published", M.Education.title.ilike(like)).limit(5):
            add("education", e.title, e.slug, e.summary, "/education")
    if type in ("all", "schemes"):
        for s in db.query(M.Scheme).filter(M.Scheme.status == "published", M.Scheme.title.ilike(like)).limit(5):
            add("scheme", s.title, s.slug, s.summary, "/schemes")
    if type in ("all", "advertisements"):
        for a in db.query(M.Ad).filter(M.Ad.status == "approved", M.Ad.title.ilike(like)).limit(10):
            add("advertisement", a.title, a.slug, a.description, f"/advertisements/{a.slug}")
    if type in ("all", "districts"):
        for d in db.query(M.District).filter(or_(M.District.name.ilike(like), M.District.name_bn.ilike(like))).limit(8):
            add("district", d.name, d.slug, d.headquarters, f"/districts/{d.slug}")
    if type in ("all", "events"):
        for e in db.query(M.EventItem).filter(M.EventItem.status == "published", M.EventItem.title.ilike(like)).limit(5):
            add("event", e.title, e.slug, e.description, "/events")
    if not results:  # simple typo tolerance: fuzzy title match over published titles
        import difflib
        cands = [
            (n.title, f"/news/{n.slug}", "news")
            for n in db.query(M.News).filter_by(status="published").limit(300).all()
        ] + [
            (j.title, f"/jobs/{j.slug}", "jobs")
            for j in db.query(M.Job).filter_by(status="published").limit(300).all()
        ]
        for title, url, typ in cands:
            if difflib.SequenceMatcher(None, q.lower(), title.lower()).ratio() > 0.55:
                results.append({"type": typ, "title": title, "slug": url, "description": "Fuzzy match", "url": url})
    return {"items": results[skip:skip + limit], "total": len(results)}
