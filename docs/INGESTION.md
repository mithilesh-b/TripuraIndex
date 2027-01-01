# News and recruitment ingestion

The backend now owns collection, a durable database queue, semantic change history, and the existing news/jobs read models. Inngest orchestrates scheduled work when configured. Redis and QStash are not required.

## Sources

These domains are registered idempotently on backend startup:

| Source | Collection |
| --- | --- |
| tpsc.onlinetripura.in | Application portal plus TPSC government notices/PDFs |
| jrbtripura.com | JRBT site plus Employment Directorate notices; the commercial domain is secondary until its current ownership is verified |
| recruitment.industriestripura.in | HTML notices, PDFs, recommendation lists and extensions |
| tripura.gov.in/recruitments | Official recruitment rows. The title cell identifies the PDF. The separate government news source keeps its own configuration. |
| www.drdo.gov.in/drdo/en/offerings/vacancies | Official vacancy detail pages, dates, attachment links and pagination. Supporting PDFs remain links on the same notice. |
| tripurajobportal.com | Public HTML/feed or optional JavaScript listing |
| tripuracareer.in | Public HTML/feed |
| jobstripura.com | Public HTML/feed; a changed/empty site requires an updated adapter |
| tripuratimes.com | Article headline, source link and publication date |
| tripurachronicle.in | Feed/HTML article metadata |
| tripurainfo.com | ASP article detail routes; service/navigation links excluded |
| tripurainfoway.com | News detail routes |
| jagarantripura.com | Feed/dated article routes, including Bengali headlines |

The first scan is bounded, not a complete historical archive. The default is 40 discovered links per page, three listing levels, and a two-hour refresh per source. Admin settings can change the interval (minimum 30 minutes), public start URLs, exact extra hostnames, adapter, and discovery limits. Existing source settings are preserved on restart.

Robots rules, rate limits, TLS validation, redirect/host/DNS restrictions, size limits, and access challenges apply. A blocked/empty/changed source is recorded as such. No login, CAPTCHA bypass, or proxy rotation is implemented. JavaScript sites may require site-specific public API mappings even with Chromium installed. Publisher article prose is not copied into the database; news stores metadata with links to the publisher plus featured image metadata and, when bounded public fetching and Pillow validation succeed (max 5 MB, min 64×64, max 30 MP), the validated image bytes in `news_images` with source URL and publisher credit. Public job documents supply factual fields and short evidence excerpts. Scanned PDFs need Tesseract; unresolved dates/fields remain unknown or pending review. Admin `POST /api/admin/backfill-images` scans published stories lacking stored images (newest and Jagaran Tripura first), checks article pages for image metadata and stores validated bytes with `stored` / `failed` / `unavailable` statuses. Raw publisher image URLs alone are never hotlinked by the frontend; only a stored, validated image is served locally via `/api/news/{slug}/image` (frontend proxy `/api/news-image/{slug}`).

## Running locally now

From the repository root in PowerShell:

```powershell
# Use a Python 3.11 virtual environment. The workspace .venv is already installed.
& '.venv/Scripts/python.exe' -m pip install -r backend/requirements.txt
Set-Location backend
& '../.venv/Scripts/python.exe' -m app.ingestion bootstrap --run --max-tasks 200 --workers 2
& '../.venv/Scripts/python.exe' -m app.ingestion status
```

If the environment was created with uv and has no pip, use `uv pip install --python .venv/Scripts/python.exe -r backend/requirements.txt` from the root instead. The CLI loads `backend/.env`; run it from `backend/` to keep relative SQLite paths consistent.

`bootstrap` registers sources and queues due resources; `enqueue` queues due resources; `work` drains ready tasks; `status` prints counts. `--source tripuracareer.in` restricts enqueueing to one source. `--force` also queues known documents now. `--run` drains ready tasks after enqueueing, including already queued work from other sources. Retry tasks wait until `available_at`, so run the worker again or keep the local scheduler running.

With `ENABLE_INNGEST=false` and `ENABLE_SCHEDULER=true`, the running backend checks the queue every minute, collects due sources every two hours, retries eligible failures, and runs daily expiry/calendar maintenance. The old synchronous collectors are no longer scheduled alongside this pipeline. `INGESTION_LOCAL_WORKER=true` additionally processes admin requests in a local background thread. The local scheduler is a development/small-deployment fallback: downtime pauses execution, while queued state survives in the database.

## Inngest configuration

Add the following backend-only values to `backend/.env` or the deployment secret manager:

```dotenv
ENABLE_INNGEST=true
INNGEST_APP_ID=tripura-index
INNGEST_EVENT_KEY=your-event-key
INNGEST_SIGNING_KEY=your-signing-key
INNGEST_DEV=false
ENABLE_SCHEDULER=false
INGESTION_LOCAL_WORKER=false
```

Restart the backend, deploy it on an always-available host with outbound source access and database access, and sync its public `https://<api-host>/api/inngest` endpoint in Inngest. The SDK authenticates cloud callbacks using the signing key. The orchestration service does not host the Python scraping process. No cloud account or deployment is created automatically.

Registered functions:

- `ingestion-dispatch`: every five minutes, queue due sources/documents and publish pending outbox events. Each source's persisted next scan still enforces its configured interval.
- `ingestion-execute`: process one resource, then dispatch discovered documents. Four concurrent tasks maximum, one per resource domain, plus database leases across sources/workers.
- `ingestion-maintenance`: daily expiry and calendar synchronization.

For local Inngest testing, use `INNGEST_DEV=true`, `ENVIRONMENT=development`, and the Inngest development server pointed at `http://127.0.0.1:8000/api/inngest`. Development mode is refused in production. Leaving cloud ingestion disabled permits local collection without any API keys. Do not expose event/signing keys through `NEXT_PUBLIC_*` variables.

Reference: [Inngest Python SDK](https://www.inngest.com/docs/reference/python).

## Optional browser and OCR

```powershell
# From repository root, install into the same backend environment:
& '.tools/bin/uv.exe' pip install --python '.venv/Scripts/python.exe' -r backend/requirements-browser.txt
$env:PLAYWRIGHT_BROWSERS_PATH='D:\Tripura Index\.tools\browsers'
& '.venv/Scripts/python.exe' -m playwright install chromium
```

Set `INGESTION_JS_ENABLED=true` and, if installed outside the default cache, `PLAYWRIGHT_BROWSERS_PATH` in the backend environment. The isolated browser allows only public GET requests to approved hosts and captures public JSON listing links as well as the rendered DOM. It does not submit forms. Install Chromium in the same environment/OS user that runs the backend. Browser sandbox support must be available on the host.

Set `INGESTION_OCR_ENABLED=true`; install Tesseract on PATH. `INGESTION_OCR_LANG=eng` is the default. `eng+ben` needs both language packs. At most ten scanned PDF pages are OCR-processed, with per-page time limits. Docker installs English/Bengali Tesseract packs; browser installation is optional through the `INSTALL_BROWSER=true` build argument.

## Change detection and duplicate prevention

This is **polling-based change detection**, not database-log CDC: third-party sites do not expose their transaction logs. It detects changes when pages/documents are next fetched; it cannot recover revisions that appear and disappear between polls.

1. Resources retain ETag, Last-Modified, content hash, last success, next check, status and source attribution. HTTP 304 avoids reparsing. Known documents are revisited independently of the listing, so an unchanged index does not hide an edited PDF.
2. Normalized URLs strip tracking parameters but preserve record IDs. HTTP/HTTPS and www aliases share a resource identity. Tripura Info's decorative title parameter is excluded from identity while its numeric article ID is preserved. Identical job PDF bytes share an identity within the same notice stage. Employer + advertisement + post + year identities merge strong cross-source matches; similar titles alone do not.
3. Database uniqueness, short serialized write transactions, per-domain leases, and fenced worker ownership make retries/concurrent delivery idempotent for known identities. No network request is made while holding a database write transaction.
4. Changed factual payloads create append-only before/after revisions, including a reversion to an earlier value. Job field changes also write `job_updates`; deadline corrections update the calendar's current date and `previous_date`. Lower-authority conflicting observations are retained for review instead of overwriting verified official records.
5. An outbox persists tasks before publishing events. Failed publication can safely repeat the same event IDs. Abandoned deliveries can be republished, expired worker leases reclaimed, and retries use bounded exponential backoff plus Retry-After. Terminal failures remain visible for explicit retry.
6. HTTP 404/410 increments missing observations and retains the existing record. It does not immediately delete a job/article. Jobs with known passed deadlines are expired by maintenance. Conflicting dates, secondary job reports and administrative notices are held for review.

Two sites may describe the same vacancy without a shared URL, PDF, or complete advertisement identity. Such semantic duplicates need editorial reconciliation; merging loosely by title could destroy distinct recruitment notices. Existing ambiguous legacy duplicates are blocked for review and never silently deleted. Changing a parser's identity/stage rules should include a migration of affected stored aliases before resuming their imports.

## Administration API

All endpoints below require an authenticated admin session/token. The existing public `/api/news`, `/api/jobs`, job-category and calendar endpoints read the materialized records.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/admin/ingestion/status` | Worker mode, key names missing, task/record/revision counts and recent errors; never key values |
| GET | `/api/admin/ingestion/sources` | Source settings, resource counts and latest checks |
| PATCH | `/api/admin/ingestion/sources/{id}` | Pause/resume, interval, start URLs, adapter and limits |
| POST | `/api/admin/ingestion/enqueue` | `{ "source_ids": ["id"], "force": true }`; IDs optional for all enabled sources; returns 202 |
| GET | `/api/admin/ingestion/tasks?state=blocked` | Queue inspection |
| POST | `/api/admin/ingestion/tasks/{id}/retry` | Reset and dispatch an inactive task |
| GET | `/api/admin/ingestion/resources?source_id=id` | Fetch validators and resource health |
| GET | `/api/admin/ingestion/items?kind=job` | Canonical ingested records |
| GET | `/api/admin/ingestion/items/{id}/history` | Semantic revisions and provenance |
| GET | `/api/admin/ingestion/observations` | Extracted observations requiring review |

`/api/admin/collect/{id}` and `/api/admin/collect-all` now enqueue background work and return 202. A manually registered existing source can join the durable pipeline. Duplicate source domains produce a conflict rather than competing schedules. The dashboard's Automatic collection panel shows source health, counts, pause/resume and retries; the existing moderation queue approves/rejects pending job records.

## Database and operations

The application uses the configured `DATABASE_URL`; SQLite and PostgreSQL are supported by the ingestion transaction strategy. Additive `ingestion_*` tables are created at startup with the existing metadata. Back up the database before deploying and grant schema creation privileges for the first startup, or apply the generated SQLAlchemy DDL through your deployment process. SQLite uses short immediate write transactions with a 30-second timeout. For multiple backend replicas or larger volume, use PostgreSQL with the same shared database for every worker.

Docker now defaults to `/app/backend-data/tripura_index.db` on the named persistent volume. If an older container wrote `/app/tripura_index.db`, copy/back up that file before replacing the container; changing the URL does not migrate an old database automatically. Setting an explicit relative DATABASE_URL in a root `.env` overrides the persistent default, so use the absolute container path or PostgreSQL there.

The Docker backend runs as UID 10001. An existing database volume must be writable by that user. Optional Chromium is installed in `/ms-playwright`, readable by the application user; its sandbox remains enabled.

Monitor blocked/failed tasks, repeated timeouts, queue age and review observations. Keep backups/retention for the queue/revision tables; they are not automatically purged. A scheduler needs a running backend or reachable Inngest callback endpoint. Re-run an unchanged source to validate deduplication after source markup or parser changes. Cloud scheduling and PostgreSQL deployment must be validated with your own credentials/host; local fixture tests do not prove availability of every third-party website.

Use `backend/start.ps1` (optionally `-Reload`) for local startup with the workspace virtual environment and backend `.env`. Admin status reports whether the scheduler is actually running, separately from cloud configuration or on-demand worker settings.

## Verification completed locally (19 December 2026)

- Backend: 37 tests passed, including concurrent mirrored-PDF imports, changed deadlines, reversions, retry recovery, stale worker fencing, protected APIs and Inngest SDK registration.
- Frontend: production build and all 21 tests passed.
- Running HTTP API: admin status, sources, tasks, records, observations and history returned 200 for an authenticated admin; an unauthenticated status request returned 401. Public news/jobs/category/calendar reads returned 200.
- Initial scans and the local scheduler stored 352 ingested records at the audit snapshot; collection continues in the background. The audit found 352 distinct public-record references and zero canonical identity conflicts among ingested records. Existing unrelated/manual records are outside that count.
- Live repeat fetches of an imported Tripura Career job and Jagaran news story retained their item/public IDs, returned `created=0` and `unchanged=1`, and added no duplicate.
- Nine source profiles produced records, including official fallbacks for TPSC/JRBT. `tripurajobportal.com` and `jobstripura.com` returned no usable matching listings in the initial scans; their blocked tasks are visible for adapter review. Individual requests to other sources also timed out and remain eligible for retry.
- Inngest cloud dispatch, a deployed PostgreSQL instance and the Docker image have not been exercised with deployment credentials/runtime. The current running backend uses the local database queue and scheduler.

Follow-up audit: the current queue drained after storing 446 ingested records (209 recruitment, 237 news; these totals include retained excluded/archived records). One unpublished job-fair duplicate was proven by matching official PDF bytes and title, linked to its canonical item, and archived with its revision history retained. The corresponding blocked document task was retried after reconciliation. Other identity conflicts continue to require review; they are not merged by loose title similarity.

Follow-up fixes add independent refresh of known pagination pages even when the root returns 304, safe handling of superseded workers without overwriting the current lease owner, and explicit browser-verification error messages. All 40 backend tests pass. Tripura Job Portal presented a browser-verification interstitial, while Jobs Tripura redirected to an empty `/lander` page; a usable publisher-approved feed/API is still needed for those two domains.

Final follow-up verification: 449 ingested records at the latest snapshot, zero canonical identity conflicts among non-archived records, scheduler confirmed running, protected status returns 401 without authentication and all checked admin/public reads return 200. The frontend production build and all 21 tests passed again. A consistent SQLite backup was written to `backup/after-ingestion-20261219-214402.db` and passed `PRAGMA integrity_check`. A generated private JWT secret replaced the local placeholder; previous sessions need to sign in again.
