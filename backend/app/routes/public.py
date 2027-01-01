"""Public read endpoints for districts, news, jobs, ads and search."""
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..controllers import public
from ..database import get_db

router = APIRouter()


@router.get("/health", include_in_schema=False)
@router.get("/api/health")
def health(db: Session = Depends(get_db)):
    return public.health(db)


@router.get("/api/districts")
def districts(db: Session = Depends(get_db)):
    return public.districts(db)


@router.get("/api/districts/boundaries")
def boundaries(db: Session = Depends(get_db)):
    return public.boundaries(db)


@router.get("/api/districts/{slug}/dashboard")
def district_dashboard(
    slug: str, category: str = None, type: str = None,
    date_from: str = None, date_to: str = None,
    db: Session = Depends(get_db),
):
    return public.district_dashboard(db, slug, category, type, date_from, date_to)


@router.get("/api/map/explore")
def map_explore(db: Session = Depends(get_db)):
    return public.map_explore(db)


@router.get("/api/categories")
def categories(kind: str = None, db: Session = Depends(get_db)):
    return public.categories(db, kind)


@router.get("/api/news")
def news_list(
    q: str = None, district: str = None, category: str = None,
    section: str = None,
    skip: int = 0, limit: int = 20,
    db: Session = Depends(get_db),
):
    return public.news_list(db, q, district, category, skip, limit, section)


@router.get("/api/news-by-slug/{slug}")
def news_one(slug: str, db: Session = Depends(get_db)):
    return public.news_one(db, slug)


@router.get("/api/news/{slug}/image")
def news_image(slug: str, request: Request, db: Session = Depends(get_db)):
    result = public.news_image(db, slug)
    if not result:
        raise HTTPException(404, "Image not found")
    data, content_type, sha256 = result
    etag = f'"{sha256}"'
    headers = {
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "ETag": etag,
        "X-Content-Type-Options": "nosniff",
    }
    if request.headers.get("if-none-match") in (etag, sha256):
        return Response(status_code=304, headers=headers)
    return Response(content=data, media_type=content_type, headers=headers)


@router.get("/api/job-categories")
def recruitment_categories(db: Session = Depends(get_db)):
    return public.recruitment_categories(db)


@router.get("/api/jobs")
def jobs(
    type: str = None, district: str = None, q: str = None,
    qualification: str = None, category: str = None,
    active: bool = False, closing: bool = False,
    skip: int = 0, limit: int = 20,
    db: Session = Depends(get_db),
):
    return public.jobs(db, type, district, q, qualification, category, active, closing, skip, limit)


@router.get("/api/jobs-by-slug/{slug}")
def job_one(slug: str, db: Session = Depends(get_db)):
    return public.job_one(db, slug)


@router.get("/api/recruitment-calendar")
def recruitment_calendar(
    month: str = None, from_date: str = None, to_date: str = None,
    type: str = None, org: str = None, district: str = None,
    qualification: str = None, q: str = None,
    db: Session = Depends(get_db),
):
    return public.recruitment_calendar(
        month, from_date, to_date, type, org, district, qualification, q, db
    )


@router.get("/api/advertisements")
def ads_list(
    category: str = None, district: str = None, placement: str = None,
    skip: int = 0, limit: int = 24,
    db: Session = Depends(get_db),
):
    return public.ads_list(db, category, district, placement, skip, limit)


@router.get("/api/advertisements-by-slug/{slug}")
def ad_one(slug: str, db: Session = Depends(get_db)):
    return public.ad_one(db, slug)


@router.post("/api/ads/{slug}/events")
def ad_event(slug: str, payload: dict, db: Session = Depends(get_db)):
    return public.ad_event(db, slug, payload)


@router.get("/api/education")
def education(district: str = None, db: Session = Depends(get_db)):
    return public.education(db, district)


@router.get("/api/schemes")
def schemes(db: Session = Depends(get_db)):
    return public.schemes(db)


@router.get("/api/events")
def events(db: Session = Depends(get_db)):
    return public.events(db)


@router.get("/api/tourism")
def tourism_destinations(db: Session = Depends(get_db)):
    return public.tourism_destinations(db)


@router.get("/api/search")
def search(
    q: str = "", type: str = "all", district: str = None,
    skip: int = 0, limit: int = 30,
    db: Session = Depends(get_db),
):
    return public.search(db, q, type, district, skip, limit)
