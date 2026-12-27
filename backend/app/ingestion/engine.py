"""Database-backed discovery/document queue and polling change detection."""
import datetime as dt
import os
import logging
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
from sqlalchemy import or_, case
from .. import models as M
from . import models as I
from .catalog import PROFILES, OFFICIAL_DOCUMENT_HOSTS
from .fetcher import Fetcher, FetchError, PolicyBlocked, host_allowed, render_public_html
from .identity import canonical_url, fingerprint
from .parsers import discover, extract, ParseError, ListingPage, is_official, article_url_allowed
from .repository import write_session, utcnow, aware, assert_owner, apply_item, IdentityConflict, StaleWorker, MODELS
from ..utils.news_images import fetch_validated_image


class RetryTask(Exception):
    def __init__(self, message, delay=60):
        super().__init__(message)
        self.delay = delay


def serialise(record):
    return {column.name: (value.isoformat() if isinstance(value, (dt.datetime, dt.date)) else value)
            for column in record.__table__.columns for value in [getattr(record, column.name)]}


class IngestionService:
    def __init__(self, session_factory, *, fetcher_factory=None, renderer=render_public_html, tinyfish=None):
        self.sessions = session_factory
        self.fetcher_factory = fetcher_factory or (lambda hosts: Fetcher(hosts))
        self.renderer = renderer
        self.tinyfish = tinyfish

    def register_source(self, source_id):
        """Opt an existing admin-created source into the durable pipeline."""
        with write_session(self.sessions) as db:
            if db.get(I.SourceConfig, source_id):
                return
            source = db.get(M.Source, source_id)
            if not source:
                raise ValueError("Unknown source")
            url = canonical_url(source.url)
            domain = urlsplit(url).hostname.removeprefix("www.")
            # Domain has one configuration. Keep legacy duplicate sources out
            # rather than creating competing schedules for the same publisher.
            if db.query(I.SourceConfig).filter_by(domain=domain).first():
                raise ValueError("This domain already has an ingestion source")
            db.add(I.SourceConfig(source_id=source.id, domain=domain, settings={
                "domain": domain, "name": source.name, "kind": source.kind,
                "start_urls": [url], "adapter": "auto", "official": is_official(url),
                "extra_hosts": [], "max_items": 40, "max_pages": 2}))

    def seed_sources(self):
        ids = []
        with write_session(self.sessions) as db:
            for profile in PROFILES:
                config = db.query(I.SourceConfig).filter_by(domain=profile["domain"]).first()
                if config:
                    ids.append(config.source_id)
                    continue
                source = next((source for source in db.query(M.Source).all()
                               if source.kind == profile["kind"] and (urlsplit(source.url).hostname or "").removeprefix("www.") == profile["domain"]), None)
                starts = profile.get("start_urls") or ["https://"+profile["domain"]+path for path in profile["starts"]]
                if not source:
                    source = M.Source(name=profile["name"], url=starts[0] if profile["domain"] in ("tripura.gov.in", "drdo.gov.in") else "https://"+profile["domain"]+"/", kind=profile["kind"], method="incremental", trust=95 if profile["official"] else 60, enabled=True, interval_minutes=120,
                                      notes=profile.get("note", "Public metadata and notice links; incremental collection follows robots rules."))
                    db.add(source)
                    db.flush()
                settings = {**profile, "interval_minutes": 120, "max_items": 40, "max_pages": 3,
                            "start_urls": starts}
                db.add(I.SourceConfig(source_id=source.id, domain=profile["domain"], settings=settings))
                ids.append(source.id)
        return ids

    @staticmethod
    def allowed_hosts(settings):
        domain = settings["domain"]
        extras = settings.get("extra_hosts", [])
        return list(dict.fromkeys([domain, "www."+domain, *extras, *OFFICIAL_DOCUMENT_HOSTS, "*.gov.in", "*.nic.in"]))

    @staticmethod
    def resource(db, source_id, url, *, role="item", title="", hints=None, known=None):
        url = canonical_url(url)
        key = fingerprint([source_id, url])
        resource = known.get(key) if known is not None else db.get(I.Resource, key)
        if resource is None:
            resource = I.Resource(id=key, source_id=source_id, url=url, role=role, title_hint=title, hints=hints or {}, next_check_at=utcnow())
            db.add(resource)
            db.flush()
            if known is not None:
                known[key] = resource
        elif title:
            resource.title_hint = title
        if hints:
            resource.hints = {**(resource.hints or {}), **{key: value for key, value in hints.items() if value is not None}}
        if role == "listing":
            resource.role = "listing"
        return resource

    @staticmethod
    def _enqueue(db, source, resource, *, force=False, now=None):
        return IngestionService._enqueue_many(db, source, [resource], force=force, now=now)[0]

    @staticmethod
    def _enqueue_many(db, source, resources, *, force=False, now=None):
        """Batch queue lookups; a remote database must not cost two reads per URL."""
        resources = list({resource.id: resource for resource in resources}.values())
        if not resources:
            return []
        now = now or utcnow()
        active = {task.resource_id: task for task in db.query(I.Task).filter(
            I.Task.resource_id.in_([r.id for r in resources]), I.Task.state.in_(["pending", "retry", "running"])).all()}
        interval = max(30, source.interval_minutes or 120)*60
        keys = {r.id: fingerprint([r.id, M.uid() if force else str(int(now.timestamp()) // interval)]) for r in resources if r.id not in active}
        existing = {task.dedup_key: task for task in db.query(I.Task).filter(I.Task.dedup_key.in_(list(keys.values()))).all()} if keys else {}
        tasks = []
        for resource in resources:
            task = active.get(resource.id) or existing.get(keys.get(resource.id))
            if task is None:
                task = I.Task(id=M.uid(), dedup_key=keys[resource.id], source_id=source.id, resource_id=resource.id,
                              kind="discover" if resource.role == "listing" else "document", available_at=now)
                db.add(task)
            tasks.append(task)
        db.flush()
        return tasks

    def enqueue_due(self, *, source_ids=None, force=False):
        task_ids, now = [], utcnow()
        with write_session(self.sessions) as db:
            configs = db.query(I.SourceConfig, M.Source).join(M.Source, M.Source.id == I.SourceConfig.source_id).all()
            for config, source in configs:
                if not source.enabled or (source_ids is not None and source.id not in source_ids):
                    continue
                interval = max(30, source.interval_minutes or 120)
                due = []
                if force or not config.next_scan_at or aware(config.next_scan_at) <= now:
                    for url in config.settings["start_urls"][:5]:
                        resource = self.resource(db, source.id, url, role="listing", hints={"depth": 0, "kind": source.kind})
                        if force:
                            resource.etag = resource.last_modified = None
                        due.append(resource)
                    config.next_scan_at = now+dt.timedelta(minutes=interval)
                # Recheck documents AND paginated indexes independently of the
                # root page. A root 304 must not hide edits deeper in the site.
                query = db.query(I.Resource).filter(I.Resource.source_id == source.id,
                    ~I.Resource.url.in_(config.settings["start_urls"]))
                if not force:
                    query = query.filter(or_(I.Resource.next_check_at == None, I.Resource.next_check_at <= now))
                resources = query.order_by(I.Resource.next_check_at.asc().nullsfirst()).limit(200).all()
                for resource in resources:
                    if force:
                        resource.etag = resource.last_modified = None
                    due.append(resource)
                task_ids.extend(task.id for task in self._enqueue_many(db, source, due, force=force, now=now))
        return list(dict.fromkeys(task_ids))

    def _claim(self, task_id=None):
        now, owner = utcnow(), M.uid()
        with write_session(self.sessions) as db:
            active = db.query(I.Task).filter(I.Task.state == 'running', I.Task.lease_until > now).count()
            if active >= 4 and not task_id:
                return None
            if task_id:
                task = db.get(I.Task, task_id)
            else:
                candidates = db.query(I.Task).join(M.Source, M.Source.id == I.Task.source_id).join(I.Resource, I.Resource.id == I.Task.resource_id).filter(M.Source.enabled == True, or_(I.Task.state.in_(["pending", "retry"]),
                    (I.Task.state == "running") & (I.Task.lease_until < now)), I.Task.available_at <= now)
                # Exclude busy domains BEFORE limiting. A backlog of 200 PDFs
                # from one leased host previously hid every other publisher.
                for lease in db.query(I.Lease).filter(I.Lease.expires_at > now, I.Lease.name.startswith('domain:')).all():
                    host = lease.name.removeprefix('domain:')
                    for scheme in ('https', 'http'):
                        candidates = candidates.filter(~I.Resource.url.startswith(scheme+'://'+host+'/', autoescape=True))
                # Discovery must stay ahead of rechecking historical documents.
                task = candidates.order_by(case((I.Task.kind == 'discover', 0), else_=1),
                    case((I.Resource.body_hash == None, 0), else_=1),
                    M.Source.last_run_at.asc().nullsfirst(), I.Task.available_at, I.Task.created_at, I.Task.id).first()
            if not task:
                return None
            if task.state in ("succeeded", "blocked", "failed", "cancelled"):
                return {"done": True, "id": task.id, "state": task.state, "metrics": task.metrics}
            if active >= 4:
                raise RetryTask('All ingestion workers are busy', 30)
            if aware(task.available_at) > now:
                raise RetryTask("Task is waiting for its next retry time", max(1, int((aware(task.available_at)-now).total_seconds())))
            if task.state == "running" and task.lease_until and aware(task.lease_until) > now:
                raise RetryTask("Task already has an active worker", 30)
            if task.attempts >= 5:
                task.state = "failed"
                task.error = "Attempt budget exhausted"
                return {"done": True, "id": task.id, "state": "failed", "metrics": task.metrics}
            source = db.get(M.Source, task.source_id)
            resource = db.get(I.Resource, task.resource_id)
            if not source or not source.enabled:
                task.state = "cancelled"
                return {"done": True, "id": task.id, "state": "cancelled", "metrics": {}}
            lease_name = "domain:"+(urlsplit(resource.url).hostname or "")
            lease = db.get(I.Lease, lease_name)
            if lease and aware(lease.expires_at) > now:
                raise RetryTask("Another collector is working on this domain", 30)
            until = now+dt.timedelta(minutes=10)
            if lease:
                lease.owner, lease.expires_at = owner, until
            else:
                db.add(I.Lease(name=lease_name, owner=owner, expires_at=until))
            task.state, task.lease_owner, task.lease_until = "running", owner, until
            task.attempts += 1
            config = db.get(I.SourceConfig, source.id)
            if not config:
                raise ValueError("Source has no ingestion configuration")
            result = {"id": task.id, "owner": owner, "lease_name": lease_name, "source": serialise(source),
                      "resource": serialise(resource), "settings": dict(config.settings), "attempts": task.attempts}
        return result

    def _finish(self, claim, *, state="succeeded", metrics=None, error=None, delay=0):
        try:
            return self._finish_owned(claim, state=state, metrics=metrics, error=error, delay=delay)
        except StaleWorker:
            return {"id": claim["id"], "state": "superseded"}

    def _finish_owned(self, claim, *, state="succeeded", metrics=None, error=None, delay=0):
        with write_session(self.sessions) as db:
            task = assert_owner(db, claim["id"], claim["owner"])
            task.state, task.metrics, task.error = state, metrics or {}, error
            task.available_at = utcnow()+dt.timedelta(seconds=delay)
            task.completed_at = utcnow() if state in ("succeeded", "failed", "blocked", "cancelled") else None
            task.lease_owner, task.lease_until = None, None
            lease = db.get(I.Lease, claim["lease_name"])
            if lease and lease.owner == claim["owner"]:
                db.delete(lease)
            source = db.get(M.Source, task.source_id)
            source.last_run_at, source.last_status = utcnow(), "ok" if state == "succeeded" else state
            db.add(M.SourceRun(source_id=source.id, status=source.last_status,
                 found=(metrics or {}).get("found", 0), created=(metrics or {}).get("created", 0), error=error))
            if error:
                resource = db.get(I.Resource, task.resource_id)
                resource.status = state
                resource.last_checked_at = utcnow()
                if state == "blocked":
                    resource.next_check_at = utcnow()+dt.timedelta(hours=24)
        return {"id": claim["id"], "state": state, **(metrics or {}), **({"error": error} if error else {})}

    def _image_is_stored(self, payload):
        """Avoid re-downloading unchanged article images on routine rechecks."""
        image_url = payload.get("image_url")
        urls = {value for value in (payload.get("source_url"), payload.get("canonical_url")) if value}
        if not image_url or not urls:
            return False
        try:
            with self.sessions() as db:
                record = db.query(M.News).filter(M.News.source_url.in_(urls)).first()
                if record is None:
                    record = db.query(M.News).filter(M.News.canonical_url.in_(urls)).first()
                if record is None or record.image_url != image_url:
                    return False
                return db.get(M.NewsImage, record.id) is not None
        except Exception:
            return False

    def _process(self, claim):
        settings, snapshot = claim["settings"], claim["resource"]
        fetcher = self.fetcher_factory(self.allowed_hosts(settings))
        try:
            remote = settings.get('adapter') == 'tinyfish' and snapshot['role'] == 'listing'
            rendered = bool((snapshot.get("hints") or {}).get("rendered")) or settings.get("adapter") == "browser" or remote
            response = fetcher.get(snapshot["url"], etag=None if rendered else snapshot["etag"], last_modified=None if rendered else snapshot["last_modified"])
            if response.status == 304 and not snapshot["body_hash"]:
                response = fetcher.get(snapshot["url"])
            if response.status in (404, 410, 304):
                with write_session(self.sessions) as db:
                    assert_owner(db, claim["id"], claim["owner"])
                    resource = db.get(I.Resource, snapshot["id"])
                    resource.last_checked_at, resource.http_status = utcnow(), response.status
                    resource.next_check_at = utcnow()+dt.timedelta(minutes=claim["source"]["interval_minutes"] or 120)
                    resource.status = "not_modified" if response.status == 304 else "missing"
                    if response.status != 304:
                        resource.missing_count += 1
                    else:
                        resource.last_success_at = utcnow()
                        for attribution in db.query(I.Attribution).filter_by(resource_id=resource.id).all():
                            item = db.get(I.Item, attribution.item_id)
                            item.last_seen_at = utcnow()
                            record = db.get(MODELS[item.kind], item.record_id)
                            if item.kind == "news":
                                record.last_checked_at = utcnow()
                            elif item.kind == "job" and is_official(resource.url):
                                record.last_verified_at = utcnow()
                return {"unchanged": int(response.status == 304), "missing": int(response.status != 304)}
            candidates, payload, document, became_listing = [], None, None, False
            if snapshot["role"] == "listing" and remote:
                provider = self.tinyfish
                if provider is None:
                    from .tinyfish import TinyFish
                    provider = TinyFish(self.sessions)
                candidates = provider.listing(response.url, fetcher, kind=settings['kind'], limit=settings.get('max_items', 40))
                if not candidates:
                    raise ParseError('TinyFish found no matching public listing links')
            elif snapshot["role"] == "listing":
                try:
                    if rendered:
                        raise ParseError("JavaScript rendering requested")
                    candidates = discover(response.body, response.url, settings["kind"])
                except ParseError as exc:
                    if "JavaScript" not in str(exc) or os.getenv("INGESTION_JS_ENABLED", "false").lower() != "true":
                        raise
                    result = self.renderer(response.url, fetcher)
                    body, extras = result if isinstance(result, tuple) else (result, [])
                    response.body = body
                    try:
                        candidates = discover(body, response.url, settings["kind"])
                    except ParseError:
                        if not extras:
                            raise
                    candidates.extend(extras)
                    rendered = True
            else:
                try:
                    payload, candidates, document = extract(response, settings, title_hint=snapshot["title_hint"] or "", hints=snapshot.get("hints"))
                except ListingPage:
                    candidates = discover(response.body, response.url, settings["kind"])
                    became_listing = True
                source_official = settings.get("official") and (urlsplit(response.url).hostname or "").removeprefix("www.") == settings["domain"]
                if payload:
                    payload["verified_official"] = bool(payload["kind"] != "news" and (is_official(response.url) or source_official))
                if payload and payload["kind"] == "job":
                    conflicts = payload.get("evidence", {}).get("conflicts", {})
                    payload["review_required"] = bool(conflicts or not payload["verified_official"] or (document and not document.get("text_excerpt") and payload["notice_type"] == "recruitment"))
                    if re.search(r"recruitment rules|cancellation|departmental exam|programme of|tentative schedule|introduce.*system", payload["title"], re.I):
                        payload["review_required"] = True
                        payload["evidence"]["review_note"] = "Administrative/examination notice; review before presenting as a vacancy"
            image = None
            if payload and payload.get("kind") == "news" and payload.get("image_url") and not self._image_is_stored(payload):
                image = fetch_validated_image(fetcher, payload["image_url"])
            with write_session(self.sessions) as db:
                assert_owner(db, claim["id"], claim["owner"])
                source = db.get(M.Source, claim["source"]["id"])
                resource = db.get(I.Resource, snapshot["id"])
                metrics = apply_item(db, source, resource, payload, document=document, image=image) if payload else {}
                found, queued = 0, 0
                depth = (resource.hints or {}).get("depth", 0)
                # Discover unseen records before spending a scan's budget on old links.
                valid = []
                for candidate in candidates:
                    if candidate.get("kind") == "news" and candidate.get("role") != "listing" and not article_url_allowed(candidate["url"]):
                        continue
                    if not host_allowed(urlsplit(candidate["url"]).hostname, self.allowed_hosts(settings)):
                        continue
                    if candidate.get("role") == "listing" and depth >= settings.get("max_pages", 3)-1:
                        continue
                    key = fingerprint([source.id, canonical_url(candidate["url"])])
                    valid.append((key, candidate))
                known = {r.id: r for r in db.query(I.Resource).filter(I.Resource.id.in_([key for key, _ in valid])).all()} if valid else {}
                valid.sort(key=lambda entry: entry[0] in known)
                due = []
                for _, candidate in valid[:settings.get("max_items", 40)]:
                    hints = {
                        "kind": candidate.get("kind", source.kind),
                        "published_at": candidate.get("published_at"),
                        "section_labels": candidate.get("section_labels"),
                        "depth": depth+1,
                    }
                    child = self.resource(db, source.id, candidate["url"], role=candidate.get("role", "item"), title=candidate.get("title", ""), hints=hints, known=known)
                    found += 1
                    if child.id == resource.id:
                        continue
                    if not child.next_check_at or aware(child.next_check_at) <= utcnow():
                        due.append(child)
                        queued += 1
                self._enqueue_many(db, source, due)
                resource.etag = None if rendered else response.headers.get("etag")
                resource.last_modified = None if rendered else response.headers.get("last-modified")
                resource.body_hash = fingerprint(response.body)
                resource.last_checked_at = resource.last_success_at = utcnow()
                resource.http_status, resource.status, resource.missing_count = 200, "ok", 0
                resource.next_check_at = utcnow()+dt.timedelta(minutes=source.interval_minutes or 120)
                if became_listing:
                    resource.role = "listing"
                if rendered:
                    resource.hints = {**(resource.hints or {}), "rendered": True}
            return {**metrics, "found": found, "queued": queued}
        finally:
            fetcher.close()

    def execute(self, task_id=None, *, raise_retry=True):
        claim = self._claim(task_id)
        if not claim:
            return None
        if claim.get("done"):
            return {"id": claim["id"], "state": claim["state"], **(claim.get("metrics") or {})}
        try:
            metrics = self._process(claim)
            return self._finish(claim, metrics=metrics)
        except StaleWorker:
            return {"id": claim["id"], "state": "superseded"}
        except FetchError as exc:
            if exc.retryable and claim["attempts"] < 5:
                delay = max(exc.delay, min(3600, 30 * 2**claim["attempts"]))
                result = self._finish(claim, state="retry", error=str(exc), delay=delay)
                if raise_retry:
                    raise RetryTask(str(exc), delay)
                return result
            return self._finish(claim, state="failed" if exc.retryable else "blocked", error=str(exc))
        except (ParseError, IdentityConflict, ValueError) as exc:
            return self._finish(claim, state="blocked", error=str(exc)[:500])
        except Exception:
            logging.getLogger(__name__).exception("Ingestion task %s failed", claim["id"])
            delay = min(3600, 30 * 2**claim["attempts"])
            result = self._finish(claim, state="retry" if claim["attempts"] < 5 else "failed", error="Collector failed; inspect server logs and retry", delay=delay)
            if raise_retry and claim["attempts"] < 5:
                raise RetryTask(result["error"], delay)
            return result

    def retry(self, task_id):
        with write_session(self.sessions) as db:
            task = db.get(I.Task, task_id)
            if not task:
                raise ValueError("Task not found")
            if task.state == "running" and aware(task.lease_until) > utcnow():
                raise ValueError("Task already has an active worker")
            task.state, task.attempts, task.error = "pending", 0, None
            task.available_at = utcnow()
            task.lease_owner = task.lease_until = task.delivered_at = task.completed_at = None
            task.delivery_generation += 1
        return task_id

    def run_pending(self, max_tasks=100, workers=2):
        results, counter, lock = [], [0], threading.Lock()
        def work():
            while True:
                with lock:
                    if counter[0] >= max_tasks:
                        return
                    counter[0] += 1
                try:
                    result = self.execute(raise_retry=False)
                except RetryTask:
                    return
                if result is None:
                    return
                with lock:
                    results.append(result)
        with ThreadPoolExecutor(max_workers=max(1, min(workers, 4))) as executor:
            futures = [executor.submit(work) for _ in range(max(1, min(workers, 4)))]
            for future in futures:
                future.result()
        return results
