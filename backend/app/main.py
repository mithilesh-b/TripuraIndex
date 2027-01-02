"""Tripura Index API application assembly."""
import os
import datetime
from contextlib import asynccontextmanager

from dotenv import load_dotenv

# A plain "uvicorn app.main:app --reload" must use the same database as
# start.ps1 and the ingestion CLI. An explicit database selects an isolated
# environment (including tests), so do not mix in developer credentials.
if "DATABASE_URL" not in os.environ:
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"), override=False)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models as M
from .database import DB_URL, SessionLocal, _add_columns, engine, get_db
from .utils.cache import cache
from .utils.middleware import RateLimit
from .utils.runtime import scheduler_enabled
from .utils.collectors import sync_calendar_all
from .utils.seed import seed
from .utils.helpers import (
    district_ids_for, dslug, in_district, job_status, job_summary,
    published_notices, ser,
)
from .utils.google_auth import (
    configured as direct_google_configured, mode as google_auth_mode,
)
from .utils.facebook_auth import configured as facebook_configured
from .utils.neon_auth import configured as neon_auth_configured
from .controllers import (
    accounts as accounts_controller, admin as admin_controller, analytics as analytics_controller,
    ask as ask_controller, auth as auth_controller, public as public_controller,
)
from .ingestion.engine import IngestionService
from .ingestion.cloud import CloudIntegration
from .ingestion.api import make_router as ingestion_router
from .utils.neon_auth import make_router as neon_auth_router
from .routes.public import router as public_router
from .routes.ask import router as ask_router
from .routes.auth import router as auth_router
from .routes.accounts import router as accounts_router
from .routes.admin import make_router as admin_router
from .routes.admin_content import make_router as admin_content_router
from .routes.analytics import router as analytics_router

ingestion = IngestionService(SessionLocal)
inngest_integration = CloudIntegration(ingestion)


def ingestion_maintenance():
    d = SessionLocal()
    try:
        expired = admin_controller.expire_jobs_db(d)
        calendar = sync_calendar_all(d)
        try:
            analytics_cleaned = analytics_controller.purge_old(d)
        except Exception:
            d.rollback()
            analytics_cleaned = {"deleted": 0}
        return {"expired": expired, "calendar": calendar, "analytics": analytics_cleaned}
    finally:
        d.close()


@asynccontextmanager
async def lifespan(app):
    if os.getenv("ENVIRONMENT", "development").lower() == "production":
        sec = os.getenv("JWT_SECRET", "")
        if len(sec) < 24 or "dev-change" in sec:
            raise RuntimeError(
                "Refusing to start in production with a weak/default JWT_SECRET. "
                "Set a long random JWT_SECRET."
            )
    M.Base.metadata.create_all(engine)
    _add_columns()
    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()
    ingestion.seed_sources()
    sch = None
    if scheduler_enabled() and inngest_integration.client is None:
        try:
            from apscheduler.schedulers.background import BackgroundScheduler
            sch = BackgroundScheduler()

            def run_collect():
                ingestion.enqueue_due()
                ingestion.run_pending(50, 4)

            sch.add_job(
                run_collect, "interval", minutes=1, id="collect", max_instances=1,
                coalesce=True, misfire_grace_time=60,
                next_run_time=datetime.datetime.now(datetime.timezone.utc),
            )
            sch.add_job(ingestion_maintenance, "interval", hours=24, id="expire")
            sch.start()
            app.state.scheduler = sch
        except Exception as e:
            print("scheduler failed", e)
    try:
        yield
    finally:
        if sch and sch.running:
            sch.shutdown(wait=False)


app = FastAPI(title="Tripura Index API", version="2.0.0", lifespan=lifespan)


def _origin(value):
    """Normalize a configured URL (possibly with a /admin path) to its CORS origin."""
    from urllib.parse import urlsplit
    value = (value or "").strip().rstrip("/")
    if not value:
        return ""
    parts = urlsplit(value)
    if parts.scheme and parts.netloc:
        return f"{parts.scheme}://{parts.netloc}"
    return value


def _cors_origins():
    configured = [
        _origin(item)
        for item in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
        if item.strip()
    ]
    extra = [
        "http://localhost:3000", "http://127.0.0.1:3000",
        "http://localhost:3010", "http://127.0.0.1:3010",
        "http://localhost:3020", "http://127.0.0.1:3020",
        _origin(os.getenv("ADMIN_URL", "http://localhost:3020")),
    ]
    seen = set()
    origins = []
    for origin in configured + extra:
        if origin and origin not in seen:
            seen.add(origin)
            origins.append(origin)
    return origins


app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)
app.add_middleware(RateLimit)

app.include_router(public_router)
app.include_router(analytics_router)
app.include_router(ask_router)
app.include_router(accounts_router)
app.include_router(auth_router)
app.include_router(admin_router(ingestion, inngest_integration))
app.include_router(admin_content_router())
app.include_router(ingestion_router(ingestion, inngest_integration, auth_controller.admin_user))
app.include_router(neon_auth_router(
    auth_controller.neon_google, get_db, auth_controller.current_user,
    auth_controller._auth_json, auth_controller._set_session,
))
inngest_integration.configure(app, ingestion_maintenance)

# --- Backward-compatible public surface -------------------------------
# Flat imports and test patch points historically lived on app.main.
# Controllers and route handlers use the new layered modules; these aliases
# keep existing integrations and tests working during the transition.
recruitment_calendar = public_controller.recruitment_calendar
health = public_controller.health
districts = public_controller.districts
boundaries = public_controller.boundaries
district_dashboard = public_controller.district_dashboard
map_explore = public_controller.map_explore
categories = public_controller.categories
news_list = public_controller.news_list
news_one = public_controller.news_one
recruitment_categories = public_controller.recruitment_categories
jobs = public_controller.jobs
job_one = public_controller.job_one
ads_list = public_controller.ads_list
ad_one = public_controller.ad_one
ad_event = public_controller.ad_event
education = public_controller.education
schemes = public_controller.schemes
events = public_controller.events
search = public_controller.search

run_ask = ask_controller.run_ask
ask = ask_controller.ask
ask_stream = ask_controller.ask_stream
conversations = ask_controller.conversations
tool_news = ask_controller.tool_news
tool_jobs = ask_controller.tool_jobs

_frontend_url = auth_controller._frontend_url
_cookie_secure = auth_controller._cookie_secure
neon_google = auth_controller.neon_google
direct_google = auth_controller.direct_google
facebook_oauth = auth_controller.facebook_oauth
_set_session = auth_controller._set_session
_auth_json = auth_controller._auth_json
_oauth_response = auth_controller._oauth_response
_me_payload = auth_controller.me_payload
current_user = auth_controller.current_user
admin_user = auth_controller.admin_user
_google_callback_url = auth_controller.google_callback_url
_google_exchange = auth_controller.google_exchange
_google_verify = auth_controller.google_verify
providers = auth_controller.providers
logout = auth_controller.logout

overview = admin_controller.overview
src_list = admin_controller.sources_list
src_add = admin_controller.source_add
src_toggle = admin_controller.source_toggle
moderation = admin_controller.moderation
moderate = admin_controller.moderate
manual = admin_controller.manual
seo_audit = admin_controller.seo_audit
sitemap_data = admin_controller.sitemap_data
original_news_for_sitemap = admin_controller.original_news_for_sitemap
expire_jobs_db = admin_controller.expire_jobs_db
