# Tripura Index — tripuraindex.in (v2)

**Your Gateway to Tripura.** Verified Tripura news, jobs, recruitment calendar, interactive district maps/dashboards and advertisements — English & Bengali. No fake data: missing fields show “Not specified in official notification”; no data → empty states.

See the [design guide](docs/DESIGN.md) for fonts, color tokens, responsive layouts and component styles.

## Run (local)
Backend:
```powershell
# Configure backend/.env using .env.example; existing values stay private.
& './backend/start.ps1' -Reload   # uses the workspace .venv; docs: localhost:8000/docs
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
For a second development server, use a separate output folder to avoid overwriting
the main server's generated page bundles:
```powershell
$env:NEXT_DIST_DIR=".next-preview-3010"
npm run dev -- --port 3010
```
Keep `NEXT_DIST_DIR` unset for normal development and production builds. Run only
one development server per output folder.

Login as admin → `/admin`: monitor automatic collection, queue source refreshes, retry failures, moderate records, sync the calendar and run the translation pipeline.
Docker: `docker compose up --build`.

## v2 features
- **Recruitment categories and trending:** Homepage and `/jobs` show eight category cards, a category dropdown and curated trending shortcuts. Category, district, search, job type, active status and pagination work together. `GET /api/job-categories` returns published-record counts; active counts require a verified current deadline and exclude future application starts. Results/admit cards are updates rather than open vacancies. Category inference uses notification metadata; Admin can override it when adding a job.
- **Restaurants module removed** everywhere (routes redirect to /districts; API returns 404; DB tables dropped by migration).
- **District map (real boundaries):** `/districts` SVG map from `frontend/public/tripura-districts.geojson` — source: **github.com/udit-001/india-maps-data `india.geojson` (Census/LGD-derived), simplified; names normalized (Sipahijala=Sepahijala, Unokoti=Unakoti)**. Also stored in `district_boundaries` DB table via `/api/districts/boundaries`. Keyboard-accessible, search, zoom/reset, legend.
- **District dashboards:** `/districts/[slug]` + `/api/districts/{slug}/dashboard` — live stats (DB counts only), news/jobs (incl. multi-district junction tables), education, schemes, ads, events, filters (category/job type/date), official district website links.
- **Explore Tripura:** `/explore-tripura` Leaflet + OSM tiles, boundary layer + news/jobs/ads/events layers at **district centroids derived from the GeoJSON** (no invented coordinates), layer toggles, reset, info panel/bottom-sheet.
- **Recruitment calendar:** `/recruitment-calendar` (month/list, filters: type/org/district/qualification, countdowns, status), ICS export + Google Calendar links, auto-materialized `recruitment_events`; collector updates deadlines via `job_updates` + `previous_date` (corrigenda), idempotent sync.
- **News reuse:** The automatic collector stores source titles, links and dates only. It does not copy feed descriptions, article text or publisher images. Older imported records may still have images; review or remove those before launch.
- **Ask Tripura Index:** `/ask-tripura-index` (+ floating button, streaming SSE `/api/ask/stream`, saved conversations for logged-in users). Structured tools over published DB records (news/jobs/calendar/education/schemes/ads), district/qualification/intent detection, EN/BN language detection, source cards on every answer, optional Groq/OpenAI-compatible provider via backend-only `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL` (fallback: grounded extractive answers). For Groq, `AI_BASE_URL=https://api.groq.com/openai/v1`; `GROQ_API_KEY` alone is not read. Document Q&A via `job_slug` context using extracted PDF excerpts (`official_documents`).
- **Bengali:** Full UI dictionary for chrome/pages; dynamic records carry `title_bn/summary_bn + translation_status`; pipeline (`/api/admin/translate-pending`) fills them only when an AI provider succeeds; Bengali pages show a **translation-pending notice** on untranslated records instead of silently presenting English. Coverage dashboard in Admin (`/api/admin/translation-coverage`).

## Logo
[Logo.tsx](frontend/components/Logo.tsx) contains the SVG monogram with the Tripura outline and the full “TRIPURA INDEX” lockup. The header uses the [responsive logo sizes](docs/DESIGN.md#layout-and-spacing). The footer uses the light lockup. The favicon and PWA manifest use [icon.svg](frontend/app/icon.svg).

## Data / sources
The eleven requested news/recruitment domains are registered for incremental public collection every two hours. Publisher news is metadata only; official notices and PDFs supply recruitment facts. The database queue retains retries, source validators, duplicate identities, observations and change history. Neon PostgreSQL is now the configured primary database. Redis caches public category counts. QStash can orchestrate signed cloud jobs after its public backend URL is configured; Inngest remains an alternative. The local scheduler continues while cloud callbacks are unconfigured. TinyFish is an optional source adapter; current provider extraction access returns 403. See [cloud setup and verification](docs/CLOUD-INTEGRATIONS.md) and [ingestion behavior](docs/INGESTION.md).

## Env (see `.env.example` — never commit secrets)
`DATABASE_URL` (SQLite dev / Supabase Postgres prod), `JWT_SECRET`, `ADMIN_EMAIL/PASSWORD`, `AI_API_KEY/AI_BASE_URL/AI_MODEL` (optional), `ENABLE_SCHEDULER`, `NEXT_PUBLIC_API_URL/API_INTERNAL_URL/NEXT_PUBLIC_SITE_URL`, analytics/Search-Console tokens (optional).

## Tests
`cd backend && pytest tests -q` · `cd frontend && npm run build && npm test`. Frontend tests use an isolated, delayed local API to check streamed skeletons and initial loading states; build before running them. Live-verified in v2 upgrade: boundaries (8), district dashboard, calendar (T-TET 2026 closing 2027-01-05), og:image backfill (40/40 publisher articles), Ask EN/BN (jobs/news/district/no-data), restaurant removal (404 + redirects).

## Authentication (email + Google + Apple)
Email/password is built in. Social sign-in activates automatically once client IDs are set — buttons show a "not configured" state until then (never fakes success):
- **Google (free):** Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Web client → add authorised origins `https://tripuraindex.in`, `http://localhost:3000` → set `GOOGLE_CLIENT_ID` + `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (same value) on backend & frontend, rebuild frontend. Backend verifies ID tokens via Google tokeninfo (audience-checked).
- **Apple (paid):** Apple Developer Program ($99/yr) → Services ID (e.g. `in.tripuraindex.web`) with return URL `https://tripuraindex.in/auth/apple/callback` + domain verification → set `APPLE_CLIENT_ID` + `NEXT_PUBLIC_APPLE_CLIENT_ID` (same value), rebuild. Backend verifies tokens against Apple's JWKS.
- **Password reset:** `/forgot-password` → `/reset-password` (1-hour hashed tokens). Set `SMTP_HOST/PORT/USER/PASSWORD/FROM` to actually email links; without SMTP the endpoint still responds generically (no account enumeration).
All accounts are **free**; browsing/news/jobs/calendar/districts never require sign-in.

## Deployment
Frontend/backend deploy independently (Dockerfiles). Set Postgres `DATABASE_URL`, secrets, site URL; enable scheduler or external cron (collectors, expiry daily); submit the main and news sitemaps to Search Console/Bing; HTTPS at edge. Backups: Supabase PITR or DB volume snapshot. Lighthouse: run against production build (`npx lighthouse https://tripuraindex.in`) — not executed in the dev sandbox (no Chrome available); first-load JS ≈102kB max route in build output.
