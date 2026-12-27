"""Admin moderation, collection and sitemap routes."""
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from ..controllers import admin
from ..controllers.auth import admin_user
from ..database import get_db


def make_router(ingestion, inngest_integration):
    router = APIRouter()

    @router.get("/api/admin/overview")
    def overview(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.overview(db)

    @router.get("/api/admin/sources")
    def src_list(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.sources_list(db)

    @router.post("/api/admin/sources")
    def src_add(p: dict, u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.source_add(db, p)

    @router.post("/api/admin/sources/{sid}/toggle")
    def src_toggle(sid: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.source_toggle(db, sid)

    @router.post("/api/admin/collect/{sid}", status_code=202)
    def collect_one(
        sid: str, background_tasks: BackgroundTasks,
        u=Depends(admin_user), db: Session = Depends(get_db),
    ):
        return admin.collect_one(db, sid, background_tasks, ingestion, inngest_integration)

    @router.post("/api/admin/collect-all", status_code=202)
    def collect_all(
        background_tasks: BackgroundTasks,
        u=Depends(admin_user), db: Session = Depends(get_db),
    ):
        return admin.collect_all(background_tasks, ingestion, inngest_integration)

    @router.post("/api/admin/translate-pending")
    def translate_ep(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.translate_ep(db)

    @router.get("/api/admin/translation-coverage")
    def trans_cov(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.trans_cov(db)

    @router.post("/api/admin/sync-calendar")
    def sync_cal(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.sync_cal(db)

    @router.post("/api/admin/backfill-images")
    def backfill_images(limit: int = 20, u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.backfill_images(db, limit)

    @router.get("/api/admin/moderation")
    def moderation(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.moderation(db)

    @router.post("/api/admin/moderate")
    def moderate(p: dict, u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.moderate(db, p)

    @router.post("/api/admin/manual")
    def manual(p: dict, u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.manual(db, p)

    @router.get("/api/admin/seo-audit")
    def seo_audit(u=Depends(admin_user), db: Session = Depends(get_db)):
        return admin.seo_audit(db)

    @router.get("/api/sitemap-data")
    def sitemap_data(db: Session = Depends(get_db)):
        return admin.sitemap_data(db)

    @router.get("/api/news-sitemap-data")
    def original_news_for_sitemap(db: Session = Depends(get_db)):
        return admin.original_news_for_sitemap(db)

    @router.post("/internal/expire-jobs")
    def expire(db: Session = Depends(get_db)):
        return admin.expire_jobs_db(db)

    return router
