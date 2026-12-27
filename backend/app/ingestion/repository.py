"""Atomic materialisation, identities and append-only semantic revisions."""
from contextlib import contextmanager
import datetime as dt
from sqlalchemy import text
from .. import models as M
from ..utils.collectors import slugify
from ..utils.job_categories import notice_type
from ..utils.news_images import (
    IMAGE_PERMISSION_FAILED, IMAGE_PERMISSION_NOT_REQUESTED, IMAGE_PERMISSION_STORED,
    IMAGE_STATUS_FAILED, IMAGE_STATUS_STORED, IMAGE_STATUS_UNAVAILABLE,
    store_news_image,
)
from . import models as I
from .identity import canonical_url, fingerprint, identities, semantic_payload, url_identity
from .parsers import is_official

MODELS = {"news": M.News, "job": M.Job, "education": M.Education, "scheme": M.Scheme, "tourism": M.TouristSpot}
JOB_FIELDS = ("title", "organization", "post_name", "advertisement_no", "vacancies", "job_type", "location", "qualification", "age_limit", "salary", "experience", "application_start", "deadline", "fee", "selection_process", "notification_url", "apply_url", "source_url")


def utcnow():
    return dt.datetime.now(dt.timezone.utc)


def aware(value):
    return value.replace(tzinfo=dt.timezone.utc) if value and not value.tzinfo else value


@contextmanager
def write_session(factory):
    """Serialize only short database writes, including cross-source identity lookup.

    This lock covers lookup + insert + aliases + versions in one transaction.
    Network requests and PDF processing always happen outside it.
    """
    db = factory()
    try:
        if db.bind.dialect.name == "sqlite":
            db.execute(text("BEGIN IMMEDIATE"))
        elif db.bind.dialect.name == "postgresql":
            db.execute(text("SELECT pg_advisory_xact_lock(684192730)"))
        else:
            raise RuntimeError("Ingestion supports SQLite and PostgreSQL")
        yield db
        db.commit()
    except BaseException:
        db.rollback()
        raise
    finally:
        db.close()


class IdentityConflict(Exception):
    pass


class StaleWorker(IdentityConflict):
    """An obsolete worker must leave the current owner's task untouched."""


def assert_owner(db, task_id, owner):
    task = db.get(I.Task, task_id)
    if not task or task.state != "running" or task.lease_owner != owner or aware(task.lease_until) <= utcnow():
        raise StaleWorker("Worker lease expired or was replaced; stale write rejected")
    return task


def _date(value):
    return dt.date.fromisoformat(value) if isinstance(value, str) else value


def _published(value):
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00")) if isinstance(value, str) else value


def _legacy_match(db, payload, values):
    model = MODELS[payload["kind"]]
    candidates = []
    # This also adopts older records whose URLs contain tracking parameters.
    url_values = {value.split(":url:", 1)[1] for value in values if ":url:" in value}
    resource_values = {value.split(":resource:", 1)[1] for value in values if ":resource:" in value}
    for record in db.query(model).all():
        if payload["kind"] == "job" and notice_type(record) != payload.get("notice_type", "recruitment"):
            continue
        for field in ("source_url", "canonical_url", "notification_url"):
            existing = getattr(record, field, None)
            try:
                match = bool(existing and (canonical_url(existing) in url_values or url_identity(existing) in resource_values))
            except ValueError:
                match = False
            if match:
                candidates.append(record)
                break
    if len(candidates) > 1:
        # Existing duplicates are not silently deleted or merged.
        raise IdentityConflict("Multiple legacy records match this URL; editorial reconciliation required")
    return candidates[0] if candidates else None


def _status(payload, record):
    if getattr(record, "status", None) == "rejected":
        return "rejected"
    if payload.get("review_required"):
        return "pending"
    if payload["kind"] in ("job", "tourism") and not payload.get("verified_official"):
        return "pending"
    return "published"


def _calendar(db, record, old_deadline):
    if notice_type(record) != "recruitment":
        return
    for kind, day in (("opening", record.application_start), ("closing", record.deadline)):
        if not day:
            continue
        event = db.query(M.RecruitmentEvent).filter_by(job_id=record.id, kind=kind, event_date=day).first()
        if not event:
            event = db.query(M.RecruitmentEvent).filter_by(job_id=record.id, kind=kind).order_by(M.RecruitmentEvent.created_at.desc()).first()
        if not event:
            event = M.RecruitmentEvent(job_id=record.id, kind=kind)
            db.add(event)
        if kind == "closing" and old_deadline and old_deadline != day:
            event.previous_date = old_deadline
        event.event_date = day
        event.title = f"{'Application deadline' if kind == 'closing' else 'Applications open'}: {record.title}"
        event.source_url = record.notification_url or record.apply_url


def _apply_news_image(db, record, merged, image):
    """Persist publisher image metadata and, when supplied, validated bytes."""
    image_url = merged.get("image_url")
    existing = db.get(M.NewsImage, record.id)
    if not image_url and existing is not None:
        # Backfilled or previously stored bytes remain valid when a later
        # parse does not repeat the metadata (for example an older item payload).
        record.image_status = IMAGE_STATUS_STORED
        record.image_permission_status = IMAGE_PERMISSION_STORED
        return
    record.image_url = image_url
    record.image_source = merged.get("image_source")
    record.image_alt_text = merged.get("image_alt_text")
    record.image_credit = merged.get("image_credit") or record.publisher
    if image:
        store_news_image(db, record, {**image, "source_url": image_url})
        record.image_status = IMAGE_STATUS_STORED
        record.image_permission_status = IMAGE_PERMISSION_STORED
        return
    if image_url and existing is not None and (not existing.source_url or existing.source_url == image_url):
        record.image_status = IMAGE_STATUS_STORED
        record.image_permission_status = IMAGE_PERMISSION_STORED
        return
    if image_url:
        if existing is not None:
            db.delete(existing)
            db.flush()
        record.image_status = IMAGE_STATUS_FAILED
        record.image_permission_status = IMAGE_PERMISSION_FAILED
    else:
        if existing is not None:
            db.delete(existing)
            db.flush()
        record.image_status = IMAGE_STATUS_UNAVAILABLE
        record.image_permission_status = IMAGE_PERMISSION_NOT_REQUESTED


def apply_item(db, source, resource, incoming, *, document=None, image=None):
    payload = dict(incoming)
    kind = payload["kind"]
    if kind not in MODELS:
        raise ValueError("Unsupported content kind")
    values = identities(payload)
    if not values:
        raise ValueError("No stable source identity")
    aliases = db.query(I.Identity).filter(I.Identity.id.in_([fingerprint(value) for value in values])).all()
    for alias in aliases:
        if alias.value not in values:
            raise IdentityConflict("Identity digest collision; write rejected")
    item_ids = {alias.item_id for alias in aliases}
    if len(item_ids) > 1:
        raise IdentityConflict("Conflicting existing identities require editorial reconciliation")
    item = db.get(I.Item, next(iter(item_ids))) if item_ids else None
    authority = 100 if payload.get("verified_official") else 50
    model = MODELS[kind]
    created = False
    if item:
        record = db.get(model, item.record_id)
        if record is None:
            raise IdentityConflict("Materialised record is missing; reconciliation required")
    else:
        record = _legacy_match(db, payload, values)
        if record:
            item = db.query(I.Item).filter_by(kind=kind, record_id=record.id).first()
        if not item:
            item_id = M.uid()
            if not record:
                record_id = M.uid()
                kwargs = {"job_type": payload.get("job_type") or "unspecified"} if kind == "job" else {}
                record = model(id=record_id, slug=f"{slugify(payload['title'])[:45]}-{record_id}", title=payload["title"], **kwargs)
                if kind in ("news", "tourism"):
                    record.source_url = payload["source_url"]
                db.add(record)
                db.flush()
                created = True
            item = I.Item(id=item_id, canonical_key=fingerprint(values[0]), kind=kind, record_id=record.id, payload={}, authority=0, revision=0)
            db.add(item)
            db.flush()
    for value in values:
        alias_id = fingerprint(value)
        alias = db.get(I.Identity, alias_id)
        if alias and (alias.item_id != item.id or alias.value != value):
            raise IdentityConflict("Identity is already assigned to another record")
        if not alias:
            db.add(I.Identity(id=alias_id, value=value, item_id=item.id))
    attribution_id = fingerprint([item.id, source.id, resource.id])
    attribution = db.get(I.Attribution, attribution_id)
    if attribution is None:
        db.add(I.Attribution(id=attribution_id, item_id=item.id, source_id=source.id, resource_id=resource.id, url=resource.url))
    else:
        attribution.last_seen_at = utcnow()
    item.last_seen_at = utcnow()
    previous = dict(item.payload or {})
    observation_id = fingerprint([resource.id, semantic_payload(payload)])
    observation = db.get(I.Observation, observation_id)
    if observation is None:
        observation = I.Observation(id=observation_id, item_id=item.id, resource_id=resource.id, source_id=source.id, payload=semantic_payload(payload), review_required=bool(payload.get("review_required")))
        db.add(observation)
    else:
        observation.last_seen_at = utcnow()
    if previous and authority < item.authority:
        observation.review_required = any(payload.get(field) is not None and previous.get(field) != payload[field] for field in JOB_FIELDS if field not in ("source_url", "apply_url"))
        return {"created": 0, "updated": 0, "unchanged": 1, "item_id": item.id}
    merged = {**previous, **{key: value for key, value in semantic_payload(payload).items() if value is not None}}
    # Preserve known values when a document does not supply them. A changed PDF
    # losing previously parsed fields is held for review instead of inventing removals.
    if document and resource.body_hash and resource.body_hash != payload.get("document_hash"):
        missing = [field for field in JOB_FIELDS if previous.get(field) is not None and payload.get(field) is None and field not in ("apply_url", "source_url")]
        if missing:
            merged["review_required"] = True
            merged["missing_fields"] = missing
    digest = fingerprint(merged)
    if item.fingerprint == digest:
        if kind == "news":
            record.last_checked_at = utcnow()
            _apply_news_image(db, record, merged, image)
        if kind == "job" and payload.get("verified_official"):
            record.last_verified_at = utcnow()
        return {"created": 0, "updated": 0, "unchanged": 1, "item_id": item.id}
    changed = sorted(key for key in set(previous) | set(merged) if previous.get(key) != merged.get(key))
    old_deadline = record.deadline if kind == "job" else None
    old_values = {field: getattr(record, field, None) for field in JOB_FIELDS} if kind == "job" else {}
    record.title = merged["title"]
    record.status = _status(merged, record)
    district = db.query(M.District).filter_by(slug=merged.get("district_slug")).first() if merged.get("district_slug") else None
    if district:
        record.district_id = district.id
    if kind == "news":
        record.source_url = merged["source_url"]
        record.canonical_url = merged["canonical_url"]
        record.publisher = merged.get("publisher") or source.name
        record.category = merged.get("category") or "local-events"
        if merged.get("section"):
            record.section = merged["section"]
        if merged.get("publisher_section"):
            record.publisher_section = merged["publisher_section"]
        if merged.get("is_top"):
            record.is_top = True
        record.published_at = _published(merged.get("published_at"))
        record.last_checked_at = utcnow()
        record.source_id = source.id
        record.confidence = 0.9
        _apply_news_image(db, record, merged, image)
    elif kind == "job":
        for field in JOB_FIELDS:
            if merged.get(field) is not None:
                setattr(record, field, _date(merged[field]) if field in ("deadline", "application_start") else merged[field])
        if not record.job_type:
            record.job_type = "unspecified"
        record.source_id = source.id
        record.evidence = {**(record.evidence or {}), **merged.get("evidence", {}), "notice_type": merged.get("notice_type", "recruitment"), "ingestion_item_id": item.id}
        record.confidence = 0.95 if merged.get("verified_official") else 0.5
        if merged.get("verified_official"):
            record.last_verified_at = utcnow()
        if not created:
            for field, old in old_values.items():
                new = getattr(record, field, None)
                if old != new:
                    db.add(M.JobUpdate(job_id=record.id, field=field, old_value=str(old) if old is not None else None, new_value=str(new) if new is not None else None, note=f"Incremental source update, revision {item.revision+1}"))
        _calendar(db, record, old_deadline)
    else:
        if hasattr(record, "source_url"):
            record.source_url = merged["source_url"]
        if hasattr(record, "official_url"):
            record.official_url = merged["source_url"]
        if hasattr(record, "organization"):
            record.organization = merged.get("organization")
        if hasattr(record, "published_at"):
            record.published_at = _published(merged.get("published_at"))
    if district and kind in ("news", "job"):
        junction = M.NewsDistrict if kind == "news" else M.JobDistrict
        key = "news_id" if kind == "news" else "job_id"
        if not db.query(junction).filter_by(**{key: record.id, "district_id": district.id}).first():
            db.add(junction(**{key: record.id, "district_id": district.id}))
    if hasattr(record, "translation_status") and ("title" in changed or any(field in changed for field in JOB_FIELDS if field != "title")):
        record.title_bn = None
        record.translation_status = "pending"
        if hasattr(record, "summary_bn"):
            record.summary_bn = None
    if document and kind == "job":
        existing = db.query(M.OfficialDocument).filter_by(job_id=record.id, url=document["url"]).first()
        if not existing:
            existing = M.OfficialDocument(job_id=record.id, url=document["url"])
            db.add(existing)
        existing.title = document.get("title") or record.title
        existing.page_count = document.get("page_count")
        existing.text_excerpt = document.get("text_excerpt")
    item.revision += 1
    db.add(I.Revision(item_id=item.id, source_id=source.id, resource_id=resource.id, version=item.revision, fingerprint=digest, before=previous or None, after=merged, changed_fields=changed))
    item.payload, item.fingerprint, item.authority = merged, digest, authority
    db.flush()
    return {"created": int(created), "updated": int(not created), "unchanged": 0, "item_id": item.id, "revision": item.revision}
