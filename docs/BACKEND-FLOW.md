# Tripura Index — Backend Flow

This document explains how the backend is assembled, how an HTTP request travels through it, how authentication and user data work, and how ingestion and scheduled maintenance run.

The ASGI entrypoint is **`app.main:app`** (FastAPI). Run it from `backend/`:

```powershell
uvicorn app.main:app --reload --port 8000 --env-file .env
# or, from the repo root:
& './backend/start.ps1' -Reload
```

---

## 1. High-level architecture

```
Browser / Frontend (Next.js)
        │  HTTP + JSON (cookies or Bearer token)
        ▼
┌─────────────────────────────────────────────────────────────┐
│ app.main:app (FastAPI)                                      │
│                                                             │
│  Middleware:  CORSMiddleware  →  RateLimit                  │
│                                                             │
│  Routers                                                    │
│   ├─ routes/public.py     → controllers/public.py           │
│   ├─ routes/accounts.py   → controllers/accounts.py         │
│   ├─ routes/auth.py       → controllers/auth.py             │
│   ├─ routes/ask.py        → controllers/ask.py              │
│   ├─ routes/admin.py      → controllers/admin.py            │
│   ├─ ingestion/api.py     → IngestionService                │
│   └─ utils/neon_auth.py   → Neon Google auth router         │
│                                                             │
│  Database layer:  database.py (engine, SessionLocal, get_db)│
│  Models:          app/models/*.py (SQLAlchemy ORM)          │
│  Integrations:    app/utils/*.py, app/ingestion/*.py        │
└─────────────────────────────────────────────────────────────┘
        │
        ▼
  PostgreSQL/Neon (runtime; tests use an isolated SQLite file)
        │
        ├─ optional Upstash Redis cache (public category counts)
        └─ optional cloud workers (Inngest / QStash) + local scheduler
```

### Layering rules

| Layer | Location | Responsibility |
|---|---|---|
| App assembly | `app/main.py` | Creates FastAPI app, middleware, lifespan, includes routers, exposes compatibility aliases |
| Routes | `app/routes/` | Thin FastAPI handlers: parse query/body, declare dependencies, delegate |
| Controllers | `app/controllers/` | Business logic, validation, queries, orchestration |
| Models | `app/models/` | SQLAlchemy ORM tables grouped by domain |
| Utilities | `app/utils/` | Auth, OAuth providers, AI helpers, cache, seed, migration, middleware, sample data |
| Ingestion | `app/ingestion/` | Durable discovery queue, change detection, parsers, workers, cloud adapters |

`app/main.py` also re-exports controller symbols (`news_list`, `health`, `current_user`, …) so existing tests and integrations that patch `app.main.*` keep working.

---

## 2. Startup lifecycle (`lifespan`)

When the app starts, FastAPI runs the `lifespan` hook in `app/main.py`:

1. **Production JWT guard** — if `ENVIRONMENT=production`, refuses to start unless `JWT_SECRET` is at least 24 characters and is not the default/contains `dev-change`.
2. **Schema creation** — `Base.metadata.create_all(engine)` creates missing tables.
3. **Additive migrations** — `_add_columns()` adds newer columns to existing tables when needed (news image/translation fields, user OAuth fields, district websites, etc.) and drops legacy restaurant tables.
4. **Seed data** — `seed(db)` inserts baseline districts, categories, and reference data idempotently.
5. **Ingestion sources** — `ingestion.seed_sources()` registers the configured news/recruitment publisher profiles.
6. **Local scheduler (optional)** — if `ENABLE_SCHEDULER=true` and no external cloud orchestrator client is active:
   - a background APScheduler job runs every **1 minute**: `ingestion.enqueue_due()` then `ingestion.run_pending(50, 4)`;
   - a second job runs every **24 hours**: expiry of passed-deadline jobs and calendar sync.
7. On shutdown, the scheduler is stopped.

---

## 3. Request flow

```mermaid
sequenceDiagram
    participant C as Client (browser / Next.js)
    participant M as Middleware (CORS, RateLimit)
    participant R as FastAPI Router
    participant D as get_db()
    participant B as Controller
    participant DB as SQLAlchemy Session

    C->>M: HTTP request
    M->>M: CORS headers + rate limit check
    M->>R: forward
    R->>D: Depends(get_db) creates SessionLocal()
    R->>B: call controller with params + session
    B->>DB: queries / mutations
    DB-->>B: ORM rows
    B-->>R: JSON-serialisable dict/list (via ser())
    R-->>C: JSON response
    D->>DB: session.close() in finally
```

### CORS

`CORSMiddleware` allows origins from `CORS_ORIGINS` (comma-separated; default `http://localhost:3000`) with credentials and all methods/headers. Production typically lists `http://localhost:3000`, `http://localhost:3010`, and `https://tripuraindex.in`.

### Rate limiting

`app/utils/middleware.py` implements an in-memory per-IP limiter as a raw ASGI middleware:

- Applies to paths starting with `/api/ask`, `/api/recruitment`, and auth paths (`/api/auth/google`, `/api/auth/facebook`, `/api/auth/neon/`, `/api/auth/session`).
- Auth: **10 requests/minute** per IP+path; other limited paths: **30/minute**.
- Exceeding returns HTTP `429` JSON.

### Database session & serialisation

- `database.py` reads `DATABASE_URL` (loads `backend/.env` if unset; the variable is required), normalises `postgres://` → `postgresql://`, rejects SQLite outside the `ENVIRONMENT=test` automated test suite, creates the SQLAlchemy engine with pooling/keepalive settings, and exposes `SessionLocal` and the `get_db()` dependency.
- Controllers use `db.query(...)` / `db.get(...)` and commit on writes.
- `ser(obj)` in `utils/helpers.py` converts ORM columns to a JSON-safe dict (dates/datetimes → ISO strings).
- Public advertisement serialisation (`_public_ad`) additionally joins the advertiser to expose only public `business_name` and `website` — contact email/phone are not included.

---

## 4. Data model overview

Models are grouped in `app/models/`:

| Domain | Models |
|---|---|
| Locations | `District`, `DistrictBoundary`, `Locality`, `Category` |
| Sources | `Source`, `SourceRun` |
| Accounts | `User`, `PasswordResetToken` (legacy table), `ExternalIdentity`, `AuthAttempt`, `GoogleAuthAttempt`, `FacebookAuthAttempt`, `Bookmark`, `NotificationSub`, `Notification` |
| News | `News` (`news_articles`), `NewsImage` (`news_images`, validation metadata + bytes separate from list queries), `NewsDistrict`, `TranslationLog`, `Log` |
| Jobs | `Job`, `JobDistrict`, `RecruitmentEvent`, `JobUpdate`, `OfficialDocument` |
| Ads | `Advertiser`, `Ad`, `AdEvent` |
| Content | `Education`, `Scheme`, `TouristSpot`, `EventItem` |
| AI | `AiConversation`, `AiMessage` |
| Ingestion | `ingestion_*` tables in `app/ingestion/models.py`: `SourceConfig`, `Resource`, `Item`, `Identity`, `Attribution`, `Revision`, `Observation`, `Task`, `Lease` |

Published public content is filtered by `status == "published"`; ads additionally require `status == "approved"` and non-expired validity.

---

## 5. Public content API

Routes live in `app/routes/public.py`, logic in `app/controllers/public.py`.

| Endpoint | Controller | Notes |
|---|---|---|
| `GET /health`, `GET /api/health` | `health` | Service status + row counts |
| `GET /api/districts` | `districts` | Districts with published news/job/ad counts |
| `GET /api/districts/boundaries` | `boundaries` | GeoJSON features with centroid metadata |
| `GET /api/districts/{slug}/dashboard` | `district_dashboard` | District news, jobs, education, schemes, ads, events with filters |
| `GET /api/map/explore` | `map_explore` | Map layer data |
| `GET /api/categories` | `categories` | Categories (optional `kind`) |
| `GET /api/news` | `news_list` | Filters: `q`, `district`, `category`; pagination `skip`, `limit`; returns `{items, total}` |
| `GET /api/news-by-slug/{slug}` | `news_one` | Published article + related items with `has_stored_image` / `image_local_url`; 404 otherwise |
| `GET /api/news/{slug}/image` | `news_image` | Serves stored validated publisher image bytes with ETag/cache headers; 404 when absent |
| `GET /api/job-categories` | `recruitment_categories` | Category counts (optionally Redis-cached) |
| `GET /api/jobs` | `jobs` | Filters: `type`, `district`, `q`, `qualification`, `category`, `active`, `closing`; pagination |
| `GET /api/jobs-by-slug/{slug}` | `job_one` | Job detail |
| `GET /api/recruitment-calendar` | `recruitment_calendar` | Month/date-range/type/org/district/qualification/search |
| `GET /api/advertisements` | `ads_list` | Filters: `category`, `district`, `placement`; pagination; excludes expired |
| `GET /api/advertisements-by-slug/{slug}` | `ad_one` | Approved ad + public advertiser fields |
| `POST /api/ads/{slug}/events` | `ad_event` | Records impression/click/enquiry counters/events |
| `GET /api/education` | `education` | Education updates |
| `GET /api/schemes` | `schemes` | Government schemes |
| `GET /api/events` | `events` | Local events |
| `GET /api/tourism` | `tourism_destinations` | Tourist spots |
| `GET /api/search` | `search` | Cross-content search (`type`, `district`, pagination) |

Sitemap helpers (`sitemap_data`, `original_news_for_sitemap`, `seo_audit`) and admin moderation live in `controllers/admin.py`; some public sitemap routes are mounted from there.

---

## 6. Authentication & session flow

Authentication is **OAuth-only** (Google and Facebook). There is no email/password registration or login flow in the active UI/API.

```mermaid
sequenceDiagram
    participant B as Browser
    participant F as Next.js /api/auth/callback/*
    participant A as Backend /api/auth/*
    participant P as Google / Facebook
    participant DB as users + external_identities

    B->>F: click "Continue with Google/Facebook"
    F->>A: redirect to /api/auth/{provider}/login
    A->>P: redirect with state cookie + PKCE (Google)
    P->>A: redirect /api/auth/{provider}/callback?code&state
    A->>A: validate state cookie, exchange code, verify identity
    A->>DB: find/create user + external identity
    A-->>B: 303 redirect to /auth/complete?next=...
    A-->>B: Set-Cookie ti_session=<JWT>
```

### Session model

- `utils/auth.py` creates HS256 JWTs (`sub` = user id, `email`, `role`, 30-day expiry) signed with `JWT_SECRET` and decodes them.
- Successful OAuth sets an `HttpOnly`, `SameSite=Lax`, path `/` cookie named **`ti_session`** (30 days). `Secure` is enabled when `AUTH_COOKIE_SECURE=true` or the frontend URL is HTTPS.
- The frontend also receives the token in the JSON response and can send it as `Authorization: Bearer …`.
- `controllers/auth.current_user` resolves the user from Bearer token first, then `ti_session` cookie; missing/invalid token → `401`.
- `admin_user` builds on `current_user` and checks `role == "admin"` (admin access is granted when the signed-in OAuth email matches `ADMIN_EMAIL`).
- Logout (`POST /api/auth/logout`) clears the cookie.

### Provider configuration & linking

- `GET /api/auth/providers` reports which providers are configured (`google`, `facebook`, `google_mode`). Buttons show setup-required state when credentials are missing.
- Google supports direct OAuth (`utils/google_auth.py`, PKCE) and legacy Neon auth (`utils/neon_auth.py`).
- Facebook OAuth lives in `utils/facebook_auth.py`; disabled until `FACEBOOK_CLIENT_ID`/`FACEBOOK_CLIENT_SECRET` are set.
- Signed-in users can link the other provider via `/api/auth/google/link` and `/api/auth/facebook/link`; matching is by verified provider email while keeping existing user IDs/bookmarks/roles.
- `GET /api/auth/diagnostics` is disabled in production (`404`).

---

## 7. Accounts, bookmarks, ads & notifications

Routes: `app/routes/accounts.py` (all except ad submission/enquiry require `current_user`).

| Endpoint | Flow |
|---|---|
| `GET /api/me` | Returns user profile + bookmarks |
| `PATCH /api/me` | Update name, language (`en`/`bn`), avatar URL, district |
| `DELETE /api/auth/account` | Deletes bookmarks, auth attempts, conversations/messages, notifications, identities, then user; clears cookie |
| `POST /api/bookmarks` | Toggles bookmark for `(item_type, item_id)`; returns `{saved}` |
| `POST /api/advertise/submit` | Creates/updates `Advertiser` for the user, creates `Ad` with `slug`, status `pending` |
| `POST /api/ads/enquire/{slug}` | Increments ad `enquiries`, logs `AdEvent(kind="enquiry")` |
| `POST /api/notifications/subscribe` | Upserts notification preferences/topics |
| `GET /api/notifications` | Lists user notifications |

### Advertisement submission rules (`controllers/accounts.py`)

- Requires `title`, authenticated user.
- Advertiser record is keyed by `user_id`; `website` is filled from `website` or `link_url`.
- `plan` defaults to `"free"`.
- `placement` defaults to `"homepage"` for **standard/featured/premium** plans; otherwise `"advertisements"` (an explicit `placement` overrides this).
- New ads are stored with `status="pending"` and do not appear publicly until moderated/approved in Admin; expired or non-approved ads are excluded from public listing/detail.

---

## 8. Ask Tripura Index (AI Q&A)

Routes in `app/routes/ask.py`, logic in `app/controllers/ask.py` and `app/utils/ai.py`.

1. **Input** — question (`q` or `question`), optional `lang`, `district`, `job_slug`, conversation id.
2. **Understanding** — detects language (English/Bengali), district, intent (news, jobs, ads, education/schemes, mixed), and qualification keywords.
3. **Retrieval tools** — queries only **published** database records:
   - `tool_news`: latest/filtered published news (optionally last 7 days, district, query terms);
   - `tool_jobs`: published jobs not past deadline, filtered by district/qualification/terms;
   - direct queries for ads, education, schemes when intent matches;
   - optional `job_slug` context with extracted official PDF document text.
4. **Answer generation** — `provider_chat` calls an OpenAI-compatible provider only if backend `AI_API_KEY` (+ `AI_BASE_URL`, `AI_MODEL`) is configured; otherwise falls back to grounded extractive answers built from records.
5. **Sources** — every answer attaches source cards/link metadata (e.g. `/news/{slug}`, `/jobs/{slug}`).
6. **Endpoints**:
   - `POST /api/ask` — non-streaming answer;
   - `POST /api/ask/stream` — SSE streamed answer (`StreamingResponse`);
   - `GET /api/conversations` — requires Bearer token, returns the user's conversations.
7. **Rate limit** — `/api/ask*` is limited to 30 requests/min/IP.

---

## 9. Ingestion pipeline (news & recruitment collection)

Detailed operational notes are in [`docs/INGESTION.md`](INGESTION.md). In short:

```
seed_sources() → SourceConfig profiles
      │
      ▼
enqueue_due()
  • Per source, if interval elapsed: queue listing start URLs
  • Queue due known resources / paginated indexes
  • Creates Task rows with dedup keys (state pending/retry)
      │
      ▼
execute(task_id)  (local worker thread OR cloud worker)
  • _claim(): lease task, skip busy domains via Lease
  • _process(): fetch page/PDF with robots/size/host policy
      • ETag / Last-Modified / content hash change detection
      • discover() new links → Resource rows + more Tasks
      • extract() structured facts (news metadata + featured image metadata, job notices)
      • fetch/validate news image outside write session (bounded Fetcher + Pillow)
      • repository.apply_item(): dedup identity, merge/authority,
        append revisions, store validated NewsImage/status, job_updates,
        calendar events, observations needing review
  • _finish(): succeeded / retry (backoff up to 5 attempts) / failed / blocked
      │
      ▼
Outbox dispatch (publish_pending)
  • Inngest mode: send events, mark delivered_at
  • QStash mode: publish signed HTTP callbacks
  • Local mode: scheduler polls every minute and runs pending tasks
```

### Key ingestion components

| File | Role |
|---|---|
| `ingestion/catalog.py` | Registered publisher profiles (domains, adapters, start URLs, official flags) |
| `ingestion/fetcher.py` | HTTP fetching, robots/rate/redirect/host policy, optional Playwright renderer, PDF fetch |
| `ingestion/parsers.py` | Listing/HTML/RSS/JSON parsing, article extraction, job notice parsing, OCR hooks |
| `ingestion/identity.py` | URL canonicalisation, fingerprints, identity keys |
| `ingestion/repository.py` | Serialized write sessions (`write_session`), item/observation/revision application, leases |
| `ingestion/engine.py` | `IngestionService`: seeding, enqueueing, claiming, processing, retries, workers |
| `ingestion/workflows.py` | Inngest functions: dispatch (every 5 min), execute (event), maintenance (daily) |
| `ingestion/cloud.py` | Engine selection (`local` / `inngest` / `qstash` / `auto`), QStash verifier & callbacks |
| `ingestion/api.py` | Admin ingestion API under `/api/admin/ingestion/*` |

### Run modes

- **Local queue / scheduler** (default when no cloud keys): jobs run inside the backend process; `ENABLE_SCHEDULER=true` runs collection every minute and maintenance daily. `INGESTION_LOCAL_WORKER=true` allows admin-triggered work to run in background tasks immediately.
- **Inngest**: `ENABLE_INNGEST=true` + `INNGEST_EVENT_KEY` + `INNGEST_SIGNING_KEY`; exposes `/api/inngest`; logic executes as cloud functions calling back into the service.
- **QStash**: `INGESTION_ENGINE=qstash` + `QSTASH_TOKEN`, signing keys, and `QSTASH_CALLBACK_BASE_URL` (HTTPS origin); callbacks at `/api/internal/qstash/{dispatch,execute,maintenance}` verified by signature.

### Maintenance

`ingestion_maintenance()` (scheduled daily or via cloud cron):
- `admin.expire_jobs_db(db)` — marks jobs with passed deadlines expired;
- `sync_calendar_all(db)` — materialises/synchronises `RecruitmentEvent` rows from published jobs.

Maintenance/helper endpoints also include expiry (`POST /internal/expire-jobs`), sitemap data, and the admin calendar/translation tools.

---

## 10. Admin flow

All `/api/admin/*` routes depend on `admin_user` (valid session + `role=admin`).

Typical flow:
1. User signs in with Google/Facebook using the email configured in `ADMIN_EMAIL` (or `role=admin` in DB).
2. `/api/admin/overview` shows counts and system state.
3. Sources: list/add/toggle, queue collection (`/api/admin/collect/{sid}`, `/api/admin/collect-all` → `202` background work), retry ingestion tasks, edit ingestion settings.
4. Moderation: review pending news/jobs/ads; `POST /api/admin/moderate` approves/rejects, which controls visibility in public APIs.
5. Maintenance actions: translation (`/api/admin/translate-pending`, `/api/admin/translation-coverage`), calendar sync, image backfill, SEO audit, manual record insertion.

---

## 11. Caching

`utils/cache.py` provides an optional Upstash Redis REST client:

- Enabled only when `UPSTASH_REDIS_REST_URL` (HTTPS) and `UPSTASH_REDIS_REST_TOKEN` are set.
- Keys are namespaced by a hash of `DATABASE_URL` so local/test/production don't collide.
- Used for public category counts; all failures silently fall back to database reads.

---

## 12. Environment variables (backend)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Required PostgreSQL/Neon URL (no runtime SQLite default; tests use isolated SQLite) |
| `JWT_SECRET` | HS256 signing key (must be strong/long in production) |
| `ENVIRONMENT` | `production` enables guards and disables diagnostics |
| `FRONTEND_URL` / `NEXT_PUBLIC_SITE_URL` | Redirect target base for OAuth |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `GOOGLE_AUTH_MODE` | Google OAuth |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_CALLBACK_URL` | Facebook OAuth |
| `ADMIN_EMAIL` | Email promoted to admin on OAuth sign-in |
| `AUTH_COOKIE_SECURE` | Force `Secure` cookies |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | Optional OpenAI-compatible Ask provider |
| `ENABLE_SCHEDULER` | Local APScheduler collection/maintenance |
| `ENABLE_INNGEST`, `INNGEST_*` | Inngest orchestration |
| `INGESTION_ENGINE`, `ENABLE_QSTASH`, `QSTASH_*` | QStash orchestration |
| `INGESTION_LOCAL_WORKER`, `INGESTION_JS_ENABLED`, `INGESTION_OCR_ENABLED` | Worker/browser/OCR options |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional Redis cache |

Secrets belong only in `backend/.env` or deployment secret storage; never in frontend `NEXT_PUBLIC_*` variables.

---

## 13. Testing & verification

From `backend/`:

```powershell
& '../.venv/Scripts/python.exe' -m pytest tests -q
```

Tests cover public API behaviour, OAuth/auth, onboarding/accounts, ingestion, job categories, cloud integrations and ad/sponsor flow. An isolated SQLite test database (`test_tripura.db`) is created during tests; do not commit it.

Health check:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

`/docs` exposes FastAPI's interactive OpenAPI documentation locally.
