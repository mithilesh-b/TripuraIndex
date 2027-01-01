"""Privacy-conscious visitor analytics: ingestion, aggregation and retention."""
import datetime as dt
import hashlib
import hmac
import ipaddress
import os
import re
import threading
from urllib.parse import unquote, urlsplit

from fastapi import HTTPException
from sqlalchemy import func, or_

from .. import models as M


PUBLIC_PAGE_PREFIXES_SKIP = (
    "/api", "/admin", "/auth", "/_next", "/static", "/assets", "/favicon",
    "/.well-known",
)
STATIC_EXT_RE = re.compile(
    r"\.(?:png|jpe?g|gif|webp|svg|ico|css|js|mjs|map|woff2?|ttf|eot|txt|xml|json|pdf|zip)$",
    re.I,
)
BOT_RE = re.compile(
    r"(?:bot\b|crawler|spider|crawl\b|slurp|bingpreview|facebookexternalhit|embedly|"
    r"headlesschrome|phantomjs|lighthouse|pagespeed|gtmetrix|pingdom|uptime|"
    r"curl/|wget/|python-requests|httpx/|go-http-client|scrapy|ahrefs|semrush)",
    re.I,
)
ID_RE = re.compile(r"^[A-Za-z0-9_-]{8,128}$")
LANG_RE = re.compile(r"^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$")
CONTROL_RE = re.compile(r"[\x00-\x1f\x7f]")

SEARCH_DOMAINS = (
    "bing.com", "yahoo.com", "yahoo.co.in", "duckduckgo.com", "yandex.",
    "baidu.com", "ecosia.org", "search.brave.com", "startpage.com", "ask.com",
    "naver.com", "seznam.cz", "qwant.com", "search.yahoo.com",
)
SOCIAL_DOMAINS = (
    "facebook.com", "fb.com", "m.facebook.com", "instagram.com", "whatsapp.com",
    "wa.me", "twitter.com", "x.com", "t.co", "linkedin.com", "lnkd.in",
    "youtube.com", "youtu.be", "reddit.com", "telegram.org", "t.me",
    "pinterest.com", "snapchat.com", "threads.net", "quora.com",
    "sharechat.com", "linkedin.cn",
)

_geo_reader_lock = threading.Lock()
_geo_reader_cache = {}


def _offset_minutes():
    try:
        return int(os.getenv("ANALYTICS_TIMEZONE_OFFSET_MINUTES", "330"))
    except ValueError:
        return 330


def _retention_days():
    try:
        return max(7, int(os.getenv("ANALYTICS_RETENTION_DAYS", "180")))
    except ValueError:
        return 180


def _hash_secret():
    return (
        os.getenv("ANALYTICS_HASH_SALT")
        or os.getenv("JWT_SECRET")
        or "tripura-index-development-analytics-salt"
    )


def _hash(value):
    return hmac.new(_hash_secret().encode("utf-8"), value.encode("utf-8"), hashlib.sha256).hexdigest()[:32]


def _clean_text(value, limit):
    if value is None:
        return None
    text = CONTROL_RE.sub(" ", str(value)).strip()
    text = re.sub(r"\s+", " ", text)
    if not text:
        return None
    return text[:limit]


def _clean_query_value(value, limit):
    text = _clean_text(value, limit)
    if not text:
        return None
    return text.lower()


def _day_for(occurred_at, offset_minutes=None):
    if offset_minutes is None:
        offset_minutes = _offset_minutes()
    if occurred_at.tzinfo is None:
        occurred_at = occurred_at.replace(tzinfo=dt.timezone.utc)
    return (occurred_at.astimezone(dt.timezone.utc) + dt.timedelta(minutes=offset_minutes)).date()


def _iso(value):
    if value is None:
        return None
    if isinstance(value, dt.datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=dt.timezone.utc)
        return value.isoformat()
    if isinstance(value, (dt.date,)):
        return value.isoformat()
    return value


def _client_ip(request):
    peer = request.client.host if request.client else "?"
    if os.getenv("ANALYTICS_TRUST_PROXY", "false").lower() == "true":
        forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-vercel-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip() or peer
    return peer


def _clean_path(raw):
    if not raw or not isinstance(raw, str):
        raise HTTPException(400, "Path is required")
    raw = raw.strip()
    if not raw.startswith("/") or raw.startswith("//"):
        raise HTTPException(400, "Path must be a public site path")
    raw = raw.split("#", 1)[0].split("?", 1)[0]
    if "\\" in raw or ".." in raw or CONTROL_RE.search(raw):
        raise HTTPException(400, "Invalid path")
    if len(raw) > 300:
        raw = raw[:300]
    if raw != "/":
        raw = raw.rstrip("/") or "/"
    lower = raw.lower()
    if any(lower == prefix or lower.startswith(prefix + "/") for prefix in PUBLIC_PAGE_PREFIXES_SKIP):
        raise HTTPException(400, "Path is not tracked")
    if STATIC_EXT_RE.search(lower):
        raise HTTPException(400, "Path is not tracked")
    return raw


def _referrer_parts(referrer, own_host):
    raw = (referrer or "").strip()
    if not raw:
        return None, "direct"
    if "://" not in raw:
        raw = "https://" + raw
    try:
        parsed = urlsplit(raw)
        host = (parsed.hostname or "").lower().rstrip(".")
    except Exception:
        return None, "direct"
    if not host or not re.match(r"^[a-z0-9.-]+$", host):
        return None, "direct"
    host = host.removeprefix("www.")
    if host in ("localhost", "127.0.0.1", "::1"):
        return None, "direct"
    own = (own_host or "").strip().lower().rstrip(".").removeprefix("www.")
    if own and (host == own or host.endswith("." + own)):
        return None, "direct"
    host = host[:255]
    if host.startswith("google.") or ".google." in host:
        return host, "search"
    for domain in SEARCH_DOMAINS:
        if host == domain or host.endswith("." + domain):
            return host, "search"
    for domain in SOCIAL_DOMAINS:
        if host == domain or host.endswith("." + domain):
            return host, "social"
    return host, "referral"


def _resolve_geo(request, ip):
    geo = {"country": None, "region": None, "city": None}
    headers = request.headers
    country = (
        headers.get("cf-ipcountry")
        or headers.get("x-vercel-ip-country")
        or headers.get("x-geo-country")
        or headers.get("x-country-code")
    )
    if country:
        code = re.sub(r"[^A-Za-z]", "", country).upper()[:2]
        if code and code not in ("XX", "T1"):
            geo["country"] = code
    region = (
        headers.get("cf-region")
        or headers.get("x-vercel-ip-country-region")
        or headers.get("x-geo-region")
    )
    city = (
        headers.get("cf-ipcity")
        or headers.get("x-vercel-ip-city")
        or headers.get("x-geo-city")
    )
    if region:
        geo["region"] = _clean_text(unquote(region), 120)
    if city:
        geo["city"] = _clean_text(unquote(city), 120)

    if not all(geo.values()):
        mm = _maxmind_lookup(ip)
        for key in ("country", "region", "city"):
            if not geo[key] and mm.get(key):
                geo[key] = _clean_text(mm[key], 120 if key != "country" else 64)
    return geo


def _maxmind_lookup(ip):
    db_path = os.getenv("GEOIP_DB_PATH", "").strip()
    if not db_path or not os.path.isfile(db_path) or not ip:
        return {}
    try:
        parsed = ipaddress.ip_address(ip)
        if parsed.is_private or parsed.is_loopback or parsed.is_link_local or parsed.is_reserved:
            return {}
    except ValueError:
        return {}
    try:
        import maxminddb  # type: ignore
    except Exception:
        return {}
    try:
        key = (db_path, os.path.getmtime(db_path))
        with _geo_reader_lock:
            cached = _geo_reader_cache.get("reader")
            if _geo_reader_cache.get("key") != key:
                cached = maxminddb.open_database(db_path)
                _geo_reader_cache["reader"] = cached
                _geo_reader_cache["key"] = key
        record = cached.get(ip) or {}
        country = ((record.get("country") or {}).get("iso_code")) or None
        subdivisions = record.get("subdivisions") or []
        region = (((subdivisions[0] if subdivisions else {}).get("names") or {}).get("en")) or None
        city = (((record.get("city") or {}).get("names") or {}).get("en")) or None
        return {"country": country, "region": region, "city": city}
    except Exception:
        return {}


def _parse_user_agent(ua):
    ua = ua or ""
    if not ua.strip():
        return "unknown", "Unknown", "Unknown"
    if BOT_RE.search(ua):
        return "bot", "Bot", "Bot"
    lower = ua.lower()
    if any(x in lower for x in ("ipad", "tablet", "kindle", "silk/")):
        device = "tablet"
    elif "android" in lower and "mobile" not in lower and "mobi" not in lower:
        device = "tablet"
    elif any(x in lower for x in ("mobi", "iphone", "ipod", "windows phone", "blackberry", "opera mini")):
        device = "mobile"
    else:
        device = "desktop"

    if "edg/" in lower or "edge/" in lower or "edga/" in lower or "edgios/" in lower:
        browser = "Edge"
    elif "opr/" in lower or "opera" in lower:
        browser = "Opera"
    elif "samsungbrowser/" in lower:
        browser = "Samsung Internet"
    elif "firefox/" in lower or "fxios/" in lower:
        browser = "Firefox"
    elif "crios/" in lower:
        browser = "Chrome"
    elif "chrome/" in lower or "chromium/" in lower:
        browser = "Chrome"
    elif "safari/" in lower:
        browser = "Safari"
    elif "msie" in lower or "trident/" in lower:
        browser = "Internet Explorer"
    else:
        browser = "Other"

    if "iphone" in lower or "ipad" in lower or "ipod" in lower:
        os_name = "iOS"
    elif "android" in lower:
        os_name = "Android"
    elif "windows" in lower:
        os_name = "Windows"
    elif "cros" in lower:
        os_name = "ChromeOS"
    elif "macintosh" in lower or "mac os x" in lower:
        os_name = "macOS"
    elif "linux" in lower:
        os_name = "Linux"
    else:
        os_name = "Other"
    return device, browser, os_name


def _language(payload, request):
    value = payload.get("language") or (request.headers.get("accept-language") or "").split(",")[0].split(";")[0]
    value = (value or "").strip()
    if value and LANG_RE.match(value):
        return value[:24]
    return None


def collect(db, payload, request):
    """Record one public pageview.

    Returns a small status object; bot/privacy-signal traffic is acknowledged
    without storing a row so the beacon never causes client-visible errors.
    """
    dnt = (request.headers.get("dnt") or "").strip()
    gpc = (request.headers.get("sec-gpc") or "").strip()
    if dnt == "1" or gpc == "1":
        return {"ok": True, "tracked": False, "reason": "privacy_signal"}

    ua = request.headers.get("user-agent") or ""
    device, browser, os_name = _parse_user_agent(ua)
    if device == "bot":
        return {"ok": True, "tracked": False, "reason": "bot"}

    path = _clean_path(payload.get("path"))
    title = _clean_text(payload.get("title"), 300)
    title = re.sub(r"\s+", " ", title) if title else None
    ip = _client_ip(request)

    visitor_id = (payload.get("visitor_id") or "").strip()
    session_id = (payload.get("session_id") or "").strip()
    visitor_seed = visitor_id if ID_RE.match(visitor_id) else f"fallback|{ip}|{ua}"
    session_seed = session_id if ID_RE.match(session_id) else f"fallback-session|{ip}|{ua}"
    visitor_hash = _hash("visitor|" + visitor_seed)
    session_hash = _hash("session|" + session_seed)

    referrer_host, referrer_category = _referrer_parts(payload.get("referrer"), payload.get("host"))
    geo = _resolve_geo(request, ip)

    occurred_at = dt.datetime.now(dt.timezone.utc)
    event = M.AnalyticsEvent(
        occurred_at=occurred_at,
        day=_day_for(occurred_at),
        path=path,
        title=title,
        event_type="pageview",
        visitor_hash=visitor_hash,
        session_hash=session_hash,
        referrer_host=referrer_host,
        referrer_category=referrer_category,
        utm_source=_clean_query_value(payload.get("utm_source"), 120),
        utm_medium=_clean_query_value(payload.get("utm_medium"), 120),
        utm_campaign=_clean_query_value(payload.get("utm_campaign"), 160),
        country=geo.get("country"),
        region=geo.get("region"),
        city=geo.get("city"),
        device=device,
        browser=browser,
        os=os_name,
        language=_language(payload, request),
    )
    try:
        db.add(event)
        db.commit()
        return {"ok": True, "tracked": True}
    except Exception:
        db.rollback()
        return {"ok": False, "tracked": False, "reason": "storage_unavailable"}


def purge_old(db, retention_days=None):
    days = _retention_days() if retention_days is None else max(1, int(retention_days))
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)
    removed = db.query(M.AnalyticsEvent).filter(M.AnalyticsEvent.occurred_at < cutoff).delete(synchronize_session=False)
    db.commit()
    return {"deleted": int(removed or 0), "retention_days": days}


def _breakdown(db, column, start_day, end_day, limit=20):
    rows = (
        db.query(
            column.label("label"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
        )
        .filter(
            M.AnalyticsEvent.day >= start_day,
            M.AnalyticsEvent.day <= end_day,
            column.isnot(None),
            column != "",
        )
        .group_by(column)
        .order_by(func.count(M.AnalyticsEvent.id).desc(), column.asc())
        .limit(limit)
        .all()
    )
    return [
        {"label": row.label, "pageviews": int(row.pageviews or 0), "visitors": int(row.visitors or 0)}
        for row in rows
    ]


def overview(db, days=30):
    try:
        days = max(1, min(int(days or 30), 365))
    except (TypeError, ValueError):
        days = 30
    now_utc = dt.datetime.now(dt.timezone.utc)
    offset = _offset_minutes()
    today = (now_utc + dt.timedelta(minutes=offset)).date()
    start_day = today - dt.timedelta(days=days - 1)
    base = db.query(M.AnalyticsEvent).filter(
        M.AnalyticsEvent.day >= start_day,
        M.AnalyticsEvent.day <= today,
    )

    pageviews = base.count()
    visitors = (
        db.query(func.count(func.distinct(M.AnalyticsEvent.visitor_hash)))
        .filter(M.AnalyticsEvent.day >= start_day, M.AnalyticsEvent.day <= today)
        .scalar()
        or 0
    )
    sessions = (
        db.query(func.count(func.distinct(M.AnalyticsEvent.session_hash)))
        .filter(M.AnalyticsEvent.day >= start_day, M.AnalyticsEvent.day <= today)
        .scalar()
        or 0
    )
    per_session = (
        db.query(
            M.AnalyticsEvent.session_hash.label("session_hash"),
            func.count(M.AnalyticsEvent.id).label("views"),
        )
        .filter(M.AnalyticsEvent.day >= start_day, M.AnalyticsEvent.day <= today)
        .group_by(M.AnalyticsEvent.session_hash)
        .subquery()
    )
    bounce_sessions = (
        db.query(func.count())
        .select_from(per_session)
        .filter(per_session.c.views == 1)
        .scalar()
        or 0
    )
    pages_per_session = round(pageviews / sessions, 2) if sessions else 0
    bounce_rate = round((bounce_sessions / sessions) * 100, 1) if sessions else 0

    today_views = db.query(func.count(M.AnalyticsEvent.id)).filter(M.AnalyticsEvent.day == today).scalar() or 0
    today_visitors = (
        db.query(func.count(func.distinct(M.AnalyticsEvent.visitor_hash)))
        .filter(M.AnalyticsEvent.day == today)
        .scalar()
        or 0
    )
    live_since = now_utc - dt.timedelta(minutes=30)
    live_pageviews = (
        db.query(func.count(M.AnalyticsEvent.id))
        .filter(M.AnalyticsEvent.occurred_at >= live_since)
        .scalar()
        or 0
    )
    live_visitors = (
        db.query(func.count(func.distinct(M.AnalyticsEvent.visitor_hash)))
        .filter(M.AnalyticsEvent.occurred_at >= live_since)
        .scalar()
        or 0
    )

    daily_rows = (
        db.query(
            M.AnalyticsEvent.day.label("day"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
            func.count(func.distinct(M.AnalyticsEvent.session_hash)).label("sessions"),
        )
        .filter(M.AnalyticsEvent.day >= start_day, M.AnalyticsEvent.day <= today)
        .group_by(M.AnalyticsEvent.day)
        .order_by(M.AnalyticsEvent.day.asc())
        .all()
    )
    daily_map = {row.day: row for row in daily_rows}
    daily = []
    cursor = start_day
    while cursor <= today:
        row = daily_map.get(cursor)
        daily.append({
            "day": cursor.isoformat(),
            "pageviews": int(row.pageviews or 0) if row else 0,
            "visitors": int(row.visitors or 0) if row else 0,
            "sessions": int(row.sessions or 0) if row else 0,
        })
        cursor += dt.timedelta(days=1)

    page_rows = (
        db.query(
            M.AnalyticsEvent.path.label("path"),
            func.max(M.AnalyticsEvent.title).label("title"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
        )
        .filter(M.AnalyticsEvent.day >= start_day, M.AnalyticsEvent.day <= today)
        .group_by(M.AnalyticsEvent.path)
        .order_by(func.count(M.AnalyticsEvent.id).desc(), M.AnalyticsEvent.path.asc())
        .limit(20)
        .all()
    )
    top_pages = [
        {
            "path": row.path,
            "title": row.title,
            "pageviews": int(row.pageviews or 0),
            "visitors": int(row.visitors or 0),
        }
        for row in page_rows
    ]

    referrer_rows = (
        db.query(
            M.AnalyticsEvent.referrer_host.label("host"),
            M.AnalyticsEvent.referrer_category.label("category"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
        )
        .filter(
            M.AnalyticsEvent.day >= start_day,
            M.AnalyticsEvent.day <= today,
            M.AnalyticsEvent.referrer_host.isnot(None),
            M.AnalyticsEvent.referrer_host != "",
        )
        .group_by(M.AnalyticsEvent.referrer_host, M.AnalyticsEvent.referrer_category)
        .order_by(func.count(M.AnalyticsEvent.id).desc(), M.AnalyticsEvent.referrer_host.asc())
        .limit(20)
        .all()
    )
    referrers = [
        {
            "host": row.host,
            "category": row.category,
            "pageviews": int(row.pageviews or 0),
            "visitors": int(row.visitors or 0),
        }
        for row in referrer_rows
    ]

    categories = _breakdown(db, M.AnalyticsEvent.referrer_category, start_day, today, limit=10)
    countries = _breakdown(db, M.AnalyticsEvent.country, start_day, today, limit=30)
    devices = _breakdown(db, M.AnalyticsEvent.device, start_day, today, limit=10)
    browsers = _breakdown(db, M.AnalyticsEvent.browser, start_day, today, limit=15)
    operating_systems = _breakdown(db, M.AnalyticsEvent.os, start_day, today, limit=15)
    languages = _breakdown(db, M.AnalyticsEvent.language, start_day, today, limit=15)

    region_rows = (
        db.query(
            M.AnalyticsEvent.country.label("country"),
            M.AnalyticsEvent.region.label("region"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
        )
        .filter(
            M.AnalyticsEvent.day >= start_day,
            M.AnalyticsEvent.day <= today,
            M.AnalyticsEvent.region.isnot(None),
            M.AnalyticsEvent.region != "",
        )
        .group_by(M.AnalyticsEvent.country, M.AnalyticsEvent.region)
        .order_by(func.count(M.AnalyticsEvent.id).desc())
        .limit(20)
        .all()
    )
    regions = [
        {
            "country": row.country,
            "region": row.region,
            "pageviews": int(row.pageviews or 0),
            "visitors": int(row.visitors or 0),
        }
        for row in region_rows
    ]

    city_rows = (
        db.query(
            M.AnalyticsEvent.country.label("country"),
            M.AnalyticsEvent.region.label("region"),
            M.AnalyticsEvent.city.label("city"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
        )
        .filter(
            M.AnalyticsEvent.day >= start_day,
            M.AnalyticsEvent.day <= today,
            M.AnalyticsEvent.city.isnot(None),
            M.AnalyticsEvent.city != "",
        )
        .group_by(M.AnalyticsEvent.country, M.AnalyticsEvent.region, M.AnalyticsEvent.city)
        .order_by(func.count(M.AnalyticsEvent.id).desc())
        .limit(25)
        .all()
    )
    cities = [
        {
            "country": row.country,
            "region": row.region,
            "city": row.city,
            "pageviews": int(row.pageviews or 0),
            "visitors": int(row.visitors or 0),
        }
        for row in city_rows
    ]

    campaign_rows = (
        db.query(
            M.AnalyticsEvent.utm_source.label("source"),
            M.AnalyticsEvent.utm_medium.label("medium"),
            M.AnalyticsEvent.utm_campaign.label("campaign"),
            func.count(M.AnalyticsEvent.id).label("pageviews"),
            func.count(func.distinct(M.AnalyticsEvent.visitor_hash)).label("visitors"),
        )
        .filter(
            M.AnalyticsEvent.day >= start_day,
            M.AnalyticsEvent.day <= today,
            or_(
                M.AnalyticsEvent.utm_source.isnot(None),
                M.AnalyticsEvent.utm_campaign.isnot(None),
            ),
        )
        .group_by(M.AnalyticsEvent.utm_source, M.AnalyticsEvent.utm_medium, M.AnalyticsEvent.utm_campaign)
        .order_by(func.count(M.AnalyticsEvent.id).desc())
        .limit(15)
        .all()
    )
    campaigns = [
        {
            "source": row.source,
            "medium": row.medium,
            "campaign": row.campaign,
            "pageviews": int(row.pageviews or 0),
            "visitors": int(row.visitors or 0),
        }
        for row in campaign_rows
    ]

    recent_rows = (
        db.query(M.AnalyticsEvent)
        .filter(M.AnalyticsEvent.day >= start_day, M.AnalyticsEvent.day <= today)
        .order_by(M.AnalyticsEvent.occurred_at.desc())
        .limit(25)
        .all()
    )
    recent = [
        {
            "occurred_at": _iso(row.occurred_at),
            "path": row.path,
            "title": row.title,
            "referrer_host": row.referrer_host,
            "referrer_category": row.referrer_category,
            "country": row.country,
            "region": row.region,
            "city": row.city,
            "device": row.device,
            "browser": row.browser,
            "os": row.os,
        }
        for row in recent_rows
    ]

    return {
        "range": {
            "days": days,
            "start_day": start_day.isoformat(),
            "end_day": today.isoformat(),
            "timezone_offset_minutes": offset,
            "retention_days": _retention_days(),
            "generated_at": now_utc.isoformat(),
        },
        "totals": {
            "pageviews": int(pageviews),
            "visitors": int(visitors),
            "sessions": int(sessions),
            "pages_per_session": pages_per_session,
            "bounce_sessions": int(bounce_sessions),
            "bounce_rate": bounce_rate,
            "today_pageviews": int(today_views),
            "today_visitors": int(today_visitors),
            "live_visitors": int(live_visitors),
            "live_pageviews": int(live_pageviews),
        },
        "daily": daily,
        "top_pages": top_pages,
        "referrers": referrers,
        "referrer_categories": categories,
        "countries": countries,
        "regions": regions,
        "cities": cities,
        "devices": devices,
        "browsers": browsers,
        "operating_systems": operating_systems,
        "languages": languages,
        "campaigns": campaigns,
        "recent": recent,
    }
