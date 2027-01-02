# Tripura Index — tripuraindex.in (v2)

**Your Gateway to Tripura.** Verified Tripura news, jobs, recruitment calendar, interactive district maps/dashboards and advertisements — English & Bengali. No fake data: missing fields show “Not specified in official notification”; no data → empty states.

See the [design guide](docs/DESIGN.md) for fonts, color tokens, responsive layouts and component styles.

## Run (local)
Backend:
```powershell
# Configure backend/.env using .env.example; existing values stay private.
python -m venv backend/.venv
& 'backend/.venv/Scripts/python.exe' -m pip install -r backend/requirements.txt
& './backend/start.ps1' -Reload   # uses backend/.venv; docs: localhost:8000/docs
# With another activated Python environment:
# cd backend
# python -m pip install -r requirements.txt
# python -m uvicorn app.main:app --reload --port 8000 --env-file .env
```
Frontend:
```powershell
cd frontend; npm install
$env:NEXT_PUBLIC_API_URL="http://localhost:8000"; $env:API_INTERNAL_URL="http://localhost:8000"
npm run dev   # http://localhost:3000
```
The separate [Next.js 16 frontend](frontend2/README.md) can be run from `frontend2`; the existing `frontend` remains the default Docker Compose service.

For a second development server, use a separate output folder to avoid overwriting
the main server's generated page bundles:
```powershell
$env:NEXT_DIST_DIR=".next-preview-3010"
npm run dev -- --port 3010
```
Keep `NEXT_DIST_DIR` unset for normal development and production builds. Run only
one development server per output folder.

Login as admin → `/admin`: monitor automatic collection, queue source refreshes, retry failures, moderate records, sync the calendar and run the translation pipeline.
The full editorial admin panel lives in `admin/` (Vite + React, `http://localhost:3020` locally; built under `/admin/` for Vercel):
```powershell
cd admin; npm install; npm run dev   # or: npm run build; npm run preview  # preview at /admin/
```
It supports admin email/password sign-in (create or reset an account with `backend/scripts/set_admin_password.py --email ...`) and Google OAuth as a fallback; set `ADMIN_URL` in `backend/.env` to `http://localhost:3020` locally or `https://tripuraindex.in/admin` in production so OAuth completes back in the admin app. See [admin/README.md](admin/README.md).
Docker: `docker compose up --build`.

## v2 features
- **Recruitment categories and trending:** Homepage and `/jobs` show eight category cards, a category dropdown and curated trending shortcuts. Category, district, search, job type, active status and pagination work together. `GET /api/job-categories` returns published-record counts; active counts require a verified current deadline and exclude future application starts. Results/admit cards are updates rather than open vacancies. Category inference uses notification metadata; Admin can override it when adding a job.
- **Restaurants module removed** everywhere (routes redirect to /districts; API returns 404; DB tables dropped by migration).
- **District map (real boundaries):** `/districts` SVG map from `frontend/public/tripura-districts.geojson` — source: **github.com/udit-001/india-maps-data `india.geojson` (Census/LGD-derived), simplified; names normalized (Sipahijala=Sepahijala, Unokoti=Unakoti)**. Also stored in `district_boundaries` DB table via `/api/districts/boundaries`. Keyboard-accessible, search, zoom/reset, legend.
- **District dashboards:** `/districts/[slug]` + `/api/districts/{slug}/dashboard` — live stats (DB counts only), news/jobs (incl. multi-district junction tables), education, schemes, ads, events, filters (category/job type/date), official district website links.
- **Explore Tripura:** `/explore-tripura` Leaflet + OSM tiles, boundary layer + news/jobs/ads/events layers at **district centroids derived from the GeoJSON** (no invented coordinates), layer toggles, reset, info panel/bottom-sheet.
- **Recruitment calendar:** `/recruitment-calendar` (month/list, filters: type/org/district/qualification, countdowns, status), ICS export + Google Calendar links, auto-materialized `recruitment_events`; collector updates deadlines via `job_updates` + `previous_date` (corrigenda), idempotent sync.
- **News reuse:** The automatic collector stores source titles, links, dates and publication metadata. It validates featured publisher image metadata (`og:image`, `twitter:image`, `link rel=image_src`, JSON-LD), downloads bounded image bytes through the SSRF/robots-aware fetcher, validates them with Pillow, and stores them locally with publisher credit and source attribution. Article prose and feed descriptions are not copied. Stories without stored validated bytes fall back to labelled illustrative library photos or a neutral placeholder.
- **Ask Tripura Index:** `/ask-tripura-index` (+ floating button, streaming SSE `/api/ask/stream`, saved conversations for logged-in users). Structured tools over published DB records (news/jobs/calendar/education/schemes/ads), district/qualification/intent detection, EN/BN language detection, source cards on every answer, optional Groq/OpenAI-compatible provider via backend-only `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL` (fallback: grounded extractive answers). For Groq, `AI_BASE_URL=https://api.groq.com/openai/v1`; `GROQ_API_KEY` alone is not read. Document Q&A via `job_slug` context using extracted PDF excerpts (`official_documents`).
- **Bengali:** Full UI dictionary for chrome/pages; dynamic records carry `title_bn/summary_bn + translation_status`; pipeline (`/api/admin/translate-pending`) fills them only when an AI provider succeeds; Bengali pages show a **translation-pending notice** on untranslated records instead of silently presenting English. Coverage dashboard in Admin (`/api/admin/translation-coverage`).
- **Audience analytics:** First-party tracking in `frontend2` (`components/AnalyticsTracker.tsx`) posts public pageviews to `POST /api/analytics/collect`; the backend stores hashed visitor/session IDs, referrer hosts/categories, UTM tags, coarse geo (CDN headers or optional self-hosted GeoIP DB), device/browser/OS/language and serves admin-only aggregate reports from `GET /api/admin/analytics/overview?days=30`. The standalone admin app has an **Analytics** section with traffic trends, top pages, referrers, geo, devices and recent visits. No raw IP/user-agent/client ID is stored; DNT/GPC and bots are skipped; retention defaults to 180 days (`ANALYTICS_RETENTION_DAYS`). See `/privacy` and `.env.example` (`ANALYTICS_HASH_SALT`, `ANALYTICS_TRUST_PROXY`, `GEOIP_DB_PATH`).

## Logo
[Logo.tsx](frontend/components/Logo.tsx) contains the SVG monogram with the Tripura outline and the full “TRIPURA INDEX” lockup. The header uses the [responsive logo sizes](docs/DESIGN.md#layout-and-spacing). The footer uses the light lockup. The favicon and PWA manifest use [icon.svg](frontend/app/icon.svg).

## Data / sources
The eleven requested news/recruitment domains are registered for incremental public collection every two hours. Publisher news is metadata plus validated, credited featured images stored locally; article prose is not copied. Official notices and PDFs supply recruitment facts. The database queue retains retries, source validators, duplicate identities, observations and change history. Neon PostgreSQL is now the configured primary database. Redis caches public category counts. QStash can orchestrate signed cloud jobs after its public backend URL is configured; Inngest remains an alternative. The local scheduler continues while cloud callbacks are unconfigured. TinyFish is an optional source adapter; current provider extraction access returns 403. See [cloud setup and verification](docs/CLOUD-INTEGRATIONS.md) and [ingestion behavior](docs/INGESTION.md).

## Env (see `.env.example` — never commit secrets)
`DATABASE_URL` (PostgreSQL required for runtime, e.g. Neon; tests use an isolated SQLite file), `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_URL`, `GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL`, `FACEBOOK_CLIENT_ID/SECRET/CALLBACK_URL`, `AI_API_KEY/AI_BASE_URL/AI_MODEL` (optional), `ENABLE_SCHEDULER`, `NEXT_PUBLIC_API_URL/API_INTERNAL_URL/NEXT_PUBLIC_SITE_URL`, first-party analytics (`NEXT_PUBLIC_ANALYTICS_ENABLED`, `ANALYTICS_HASH_SALT`, `ANALYTICS_RETENTION_DAYS`, `ANALYTICS_TIMEZONE_OFFSET_MINUTES`, `ANALYTICS_TRUST_PROXY`, optional `GEOIP_DB_PATH`), Search-Console tokens (optional).

## Backend layout
`backend/app/` uses layers so routes stay thin and business logic is easy to find:
- `routes/` — FastAPI routers, request/query parsing and dependency wiring only.
- `controllers/` — business logic for public content, Ask, auth, accounts and admin operations.
- `models/` — SQLAlchemy models grouped by domain (`accounts`, `jobs`, `news`, `locations`, `ads`, `content`, `ai`, `sources`).
- `utils/` — integrations and shared helpers (OAuth, AI, collectors, cache, seed data, middleware, diagnostics, migration).
- `ingestion/` — durable collection engine, adapters, workflows and ingestion API.
- `database.py` — engine/session factory and schema maintenance. `main.py` only assembles the app, lifespan and compatibility exports; `app.main:app` remains the ASGI entrypoint.

## Tests
`cd backend && pytest tests -q` · `cd frontend && npm run build && npm test`. Frontend tests use an isolated, delayed local API to check streamed skeletons and initial loading states; build before running them. Live-verified in v2 upgrade: boundaries (8), district dashboard, calendar (T-TET 2026 closing 2027-01-05), og:image backfill (40/40 publisher articles), Ask EN/BN (jobs/news/district/no-data), restaurant removal (404 + redirects).

## Authentication (public site: Google + Facebook OAuth; admin app: email/password or Google)
The public site is OAuth-only — there is no public email/password registration, login, password reset, email verification or Apple sign-in. The standalone admin app (`admin/`) also accepts email/password for accounts with the `admin` role and a password hash (see `admin/README.md` and `backend/scripts/set_admin_password.py`); its public-facing `/api/auth/login` endpoint remains disabled. Both public providers activate once backend credentials are set; buttons show a setup-required state until then (never fakes success):
- **Google:** Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Web client → add authorised origins `https://tripuraindex.in`, `http://localhost:3000` and redirect URI `http://localhost:3000/api/auth/callback/google` → set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_AUTH_MODE=direct` and `GOOGLE_CALLBACK_URL` in `backend/.env`, then restart the backend.
- **Facebook:** developers.facebook.com → create an app with Facebook Login → add the Valid OAuth Redirect URI `http://localhost:8000/api/auth/facebook/callback` (production: `https://api.tripuraindex.in/api/auth/facebook/callback`) → set `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` and `FACEBOOK_CALLBACK_URL` in `backend/.env`, then restart. Requested scopes are `email,public_profile`.
- **Account linking:** signed-in users can link the other provider from `/account` without a password. Existing accounts matched by verified provider email keep their user ID, bookmarks and role, and any legacy password hash is cleared. Admin access is granted by matching `ADMIN_EMAIL` to the signed-in Google/Facebook email.
All accounts are **free**; browsing/news/jobs/calendar/districts never require sign-in.

## Deployment
The root `vercel.json` defines one Vercel Services project with three services:
- `frontend2` (Next.js) is public at `/` and calls the backend via the runtime `BACKEND_URL` service binding for server-side requests.
- `backend` (FastAPI, entrypoint `app.main:app`) serves `/api/*`, plus `api.tripuraindex.in/*` when that host is routed to the project.
- `admin` (Vite SPA) is public at `/admin` and `/admin/*`; production browser calls to `/api/*` stay same-origin.

Set the Vercel environment for `backend`: PostgreSQL `DATABASE_URL`, `JWT_SECRET`, `ENVIRONMENT=production`, `FRONTEND_URL=https://tripuraindex.in`, `ADMIN_URL=https://tripuraindex.in/admin`, `CORS_ORIGINS`, OAuth callback URLs, and `ENABLE_SCHEDULER=false` (serverless cannot run the in-process APScheduler; use QStash/Inngest or external cron for collection). Do not set `NEXT_PUBLIC_API_URL` for the production frontend build: browser requests use same-origin `/api/*`, and server code uses the `BACKEND_URL` binding. Apply schema migrations or let the first startup create tables, then submit the main and news sitemaps to Search Console/Bing; HTTPS at edge. Backups: Neon/Supabase PITR or DB snapshots. Lighthouse: run against production build (`npx lighthouse https://tripuraindex.in`) - not executed in the dev sandbox (no Chrome available); first-load JS ≈102kB max route in build output.
