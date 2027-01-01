"""Admin CRUD routes for content, advertisements, taxonomy and accounts."""
from fastapi import APIRouter, Body, Depends, File, Form, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..controllers import admin_content as c
from ..controllers.auth import admin_user
from ..database import get_db


def make_router():
    router = APIRouter(tags=["admin-content"])

    # ------------------------------------------------------------------ meta
    @router.get("/api/admin/meta")
    def admin_meta(u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.meta(db)

    # ------------------------------------------------------------------ news
    @router.get("/api/admin/news")
    def news_list(
        q: str | None = None, status: str | None = None, section: str | None = None,
        category: str | None = None, district: str | None = None,
        publisher: str | None = None, has_image: str | None = None,
        page: int = 1, limit: int = 25, sort: str | None = None,
        u=Depends(admin_user), db: Session = Depends(get_db),
    ):
        return c.news_list(db, q, status, section, category, district, publisher, has_image, page, limit, sort)

    @router.post("/api/admin/news", status_code=201)
    def news_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.news_create(db, p)

    @router.get("/api/admin/news/{news_id}")
    def news_get(news_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.news_get(db, news_id)

    @router.patch("/api/admin/news/{news_id}")
    def news_update(news_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.news_update(db, news_id, p)

    @router.delete("/api/admin/news/{news_id}")
    def news_delete(news_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.news_delete(db, news_id)

    @router.get("/api/admin/news/{news_id}/image")
    def news_image(news_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        data, content_type, _size = c.news_image_bytes(db, news_id)
        return Response(content=data, media_type=content_type, headers={"Cache-Control": "no-store"})

    @router.post("/api/admin/news/{news_id}/image/fetch")
    def news_fetch_image(news_id: str, p: dict = Body(default={}), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.news_fetch_image(db, news_id, p or {})

    @router.post("/api/admin/news/{news_id}/image/upload")
    def news_upload_image(
        news_id: str,
        file: UploadFile = File(...),
        credit: str | None = Form(None),
        source_url: str | None = Form(None),
        alt_text: str | None = Form(None),
        u=Depends(admin_user), db: Session = Depends(get_db),
    ):
        return c.news_upload_image(db, news_id, file, credit=credit, source_url=source_url, alt_text=alt_text)

    @router.delete("/api/admin/news/{news_id}/image")
    def news_remove_image(news_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.news_remove_image(db, news_id)

    # ------------------------------------------------------------------ jobs
    @router.get("/api/admin/jobs")
    def jobs_list(
        q: str | None = None, status: str | None = None, job_type: str | None = None,
        category: str | None = None, district: str | None = None, source_id: str | None = None,
        page: int = 1, limit: int = 25, sort: str | None = None,
        u=Depends(admin_user), db: Session = Depends(get_db),
    ):
        return c.jobs_list(db, q, status, job_type, category, district, source_id, page, limit, sort)

    @router.post("/api/admin/jobs", status_code=201)
    def jobs_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.jobs_create(db, p)

    @router.get("/api/admin/jobs/{job_id}")
    def jobs_get(job_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.jobs_get(db, job_id)

    @router.patch("/api/admin/jobs/{job_id}")
    def jobs_update(job_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.jobs_update(db, job_id, p)

    @router.delete("/api/admin/jobs/{job_id}")
    def jobs_delete(job_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.jobs_delete(db, job_id)

    # ------------------------------------------------------------ advertisers
    @router.get("/api/admin/advertisers")
    def advertisers_list(q: str | None = None, page: int = 1, limit: int = 25,
                         u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.advertisers_list(db, q, page, limit)

    @router.post("/api/admin/advertisers", status_code=201)
    def advertisers_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.advertisers_create(db, p)

    @router.get("/api/admin/advertisers/{advertiser_id}")
    def advertisers_get(advertiser_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.advertisers_get(db, advertiser_id)

    @router.patch("/api/admin/advertisers/{advertiser_id}")
    def advertisers_update(advertiser_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.advertisers_update(db, advertiser_id, p)

    @router.delete("/api/admin/advertisers/{advertiser_id}")
    def advertisers_delete(advertiser_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.advertisers_delete(db, advertiser_id)

    # ------------------------------------------------------------------- ads
    @router.get("/api/admin/ads")
    def ads_list(
        q: str | None = None, status: str | None = None, placement: str | None = None,
        plan: str | None = None, category: str | None = None, district: str | None = None,
        advertiser_id: str | None = None, page: int = 1, limit: int = 25,
        u=Depends(admin_user), db: Session = Depends(get_db),
    ):
        return c.ads_list(db, q, status, placement, plan, category, district, advertiser_id, page, limit)

    @router.post("/api/admin/ads", status_code=201)
    def ads_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.ads_create(db, p)

    @router.get("/api/admin/ads/{ad_id}")
    def ads_get(ad_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.ads_get(db, ad_id)

    @router.patch("/api/admin/ads/{ad_id}")
    def ads_update(ad_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.ads_update(db, ad_id, p)

    @router.delete("/api/admin/ads/{ad_id}")
    def ads_delete(ad_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.ads_delete(db, ad_id)

    # ------------------------------------------------------------- education
    @router.get("/api/admin/education")
    def education_list(q: str | None = None, status: str | None = None, district: str | None = None,
                       page: int = 1, limit: int = 25, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.education_list(db, q, status, district, page, limit)

    @router.post("/api/admin/education", status_code=201)
    def education_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.education_create(db, p)

    @router.get("/api/admin/education/{record_id}")
    def education_get(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.education_get(db, record_id)

    @router.patch("/api/admin/education/{record_id}")
    def education_update(record_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.education_update(db, record_id, p)

    @router.delete("/api/admin/education/{record_id}")
    def education_delete(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.education_delete(db, record_id)

    # --------------------------------------------------------------- schemes
    @router.get("/api/admin/schemes")
    def schemes_list(q: str | None = None, status: str | None = None, district: str | None = None,
                     page: int = 1, limit: int = 25, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.schemes_list(db, q, status, district, page, limit)

    @router.post("/api/admin/schemes", status_code=201)
    def schemes_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.schemes_create(db, p)

    @router.get("/api/admin/schemes/{record_id}")
    def schemes_get(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.schemes_get(db, record_id)

    @router.patch("/api/admin/schemes/{record_id}")
    def schemes_update(record_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.schemes_update(db, record_id, p)

    @router.delete("/api/admin/schemes/{record_id}")
    def schemes_delete(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.schemes_delete(db, record_id)

    # ---------------------------------------------------------------- events
    @router.get("/api/admin/events")
    def events_list(q: str | None = None, status: str | None = None, district: str | None = None,
                    page: int = 1, limit: int = 25, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.events_list(db, q, status, district, page, limit)

    @router.post("/api/admin/events", status_code=201)
    def events_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.events_create(db, p)

    @router.get("/api/admin/events/{record_id}")
    def events_get(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.events_get(db, record_id)

    @router.patch("/api/admin/events/{record_id}")
    def events_update(record_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.events_update(db, record_id, p)

    @router.delete("/api/admin/events/{record_id}")
    def events_delete(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.events_delete(db, record_id)

    # --------------------------------------------------------------- tourism
    @router.get("/api/admin/tourism")
    def tourism_list(q: str | None = None, status: str | None = None,
                     page: int = 1, limit: int = 25, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.tourism_list(db, q, status, page, limit)

    @router.post("/api/admin/tourism", status_code=201)
    def tourism_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.tourism_create(db, p)

    @router.get("/api/admin/tourism/{record_id}")
    def tourism_get(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.tourism_get(db, record_id)

    @router.patch("/api/admin/tourism/{record_id}")
    def tourism_update(record_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.tourism_update(db, record_id, p)

    @router.delete("/api/admin/tourism/{record_id}")
    def tourism_delete(record_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.tourism_delete(db, record_id)

    # ------------------------------------------------------------- districts
    @router.get("/api/admin/districts")
    def districts_list(u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.districts_list(db)

    @router.post("/api/admin/districts", status_code=201)
    def districts_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.districts_create(db, p)

    @router.get("/api/admin/districts/{district_id}")
    def districts_get(district_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.districts_get(db, district_id)

    @router.patch("/api/admin/districts/{district_id}")
    def districts_update(district_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.districts_update(db, district_id, p)

    @router.delete("/api/admin/districts/{district_id}")
    def districts_delete(district_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.districts_delete(db, district_id)

    # ------------------------------------------------------------ categories
    @router.get("/api/admin/categories")
    def categories_list(kind: str | None = None, q: str | None = None,
                        page: int = 1, limit: int = 100, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.categories_list(db, kind, q, page, limit)

    @router.post("/api/admin/categories", status_code=201)
    def categories_create(p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.categories_create(db, p)

    @router.get("/api/admin/categories/{category_id}")
    def categories_get(category_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.categories_get(db, category_id)

    @router.patch("/api/admin/categories/{category_id}")
    def categories_update(category_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.categories_update(db, category_id, p)

    @router.delete("/api/admin/categories/{category_id}")
    def categories_delete(category_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.categories_delete(db, category_id)

    # --------------------------------------------------------------- sources
    @router.patch("/api/admin/sources/{source_id}")
    def source_update(source_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.source_update(db, source_id, p)

    @router.delete("/api/admin/sources/{source_id}")
    def source_delete(source_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.source_delete(db, source_id)

    # ----------------------------------------------------------------- users
    @router.get("/api/admin/users")
    def users_list(q: str | None = None, role: str | None = None, page: int = 1, limit: int = 25,
                   u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.users_list(db, q, role, page, limit)

    @router.get("/api/admin/users/{user_id}")
    def user_get(user_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.user_get(db, user_id)

    @router.patch("/api/admin/users/{user_id}")
    def user_update(user_id: str, p: dict = Body(...), u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.user_update(db, user_id, p, u)

    @router.delete("/api/admin/users/{user_id}")
    def user_delete(user_id: str, u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.user_delete(db, user_id, u)

    # ------------------------------------------------------------------ logs
    @router.get("/api/admin/logs")
    def logs_list(q: str | None = None, kind: str | None = None, page: int = 1, limit: int = 50,
                  u=Depends(admin_user), db: Session = Depends(get_db)):
        return c.logs_list(db, q, kind, page, limit)

    return router
