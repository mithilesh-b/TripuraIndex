# Tripura Index — tripuraindex.in (v2)

**Your Gateway to Tripura.** Verified Tripura news, jobs, recruitment calendar, interactive district maps/dashboards, videos and advertisements — English & Bengali. No fake data: missing fields show “Not specified in official notification”; no data → empty states.

## Run (local)
Backend:
```powershell
cd backend; pip install -r requirements.txt
$env:ADMIN_EMAIL="admin@tripuraindex.in"; $env:ADMIN_PASSWORD="change-me"; $env:JWT_SECRET="change-me-long-random"
uvicorn app.main:app --reload --port 8000   # docs: /docs
```
Frontend:
```powershell
cd frontend; npm install
$env:NEXT_PUBLIC_API_URL="http://localhost:8000"; $env:API_INTERNAL_URL="http://localhost:8000"
npm run dev   # http://localhost:3000
```
Login as admin → `/admin`: Run collectors, Sync YouTube, Sync calendar, Backfill images, translation pipeline.
Docker: `docker compose up --build`.

## v2 features
- **Restaurants module removed** everywhere (routes redirect to /districts; API returns 404; DB tables dropped by migration).
- **District map (real boundaries):** `/districts` SVG map from `frontend/public/tripura-districts.geojson` — source: **github.com/udit-001/india-maps-data `india.geojson` (Census/LGD-derived), simplified; names normalized (Sipahijala=Sepahijala, Unokoti=Unakoti)**. Also stored in `district_boundaries` DB table via `/api/districts/boundaries`. Keyboard-accessible, search, zoom/reset, legend.
- **District dashboards:** `/districts/[slug]` + `/api/districts/{slug}/dashboard` — live stats (DB counts only), news/jobs (incl. multi-district junction tables), education, schemes, ads, events, filters (category/job type/date), official district website links.
- **Explore Tripura:** `/explore-tripura` Leaflet + OSM tiles, boundary layer + news/jobs/ads/events layers at **district centroids derived from the GeoJSON** (no invented coordinates), layer toggles, reset, info panel/bottom-sheet.
- **Recruitment calendar:** `/recruitment-calendar` (month/list, filters: type/org/district/qualification, countdowns, status), ICS export + Google Calendar links, auto-materialized `recruitment_events`; collector updates deadlines via `job_updates` + `previous_date` (corrigenda), idempotent sync.
- **News images:** RSS media/enclosures → og:image → twitter:image → JSON-LD per article (`image_url/source/alt/status`), admin **Backfill images**. Gov-portal pages genuinely have no og:image (honest missing state).
- **YouTube:** registry (`youtube_channels`) seeded with verified channels **PB24 News `UClbNJCw6r11-DDP39hi-Ghg`, Tripurainfo News `UCWUttk6V1J7Fd7IX59aSx-A`** (IDs verified on live channel pages). Sync via official RSS (no key) or Data API v3 if `YOUTUBE_API_KEY` set (quota-aware batches). Pages: `/videos`, `/videos/[id]` (official nocookie embed + VideoObject), `/videos/channel/[slug]`, `/video-sitemap.xml`. Add channels in Admin.
- **Ask Tripura Index:** `/ask-tripura-index` (+ floating button, streaming SSE `/api/ask/stream`, saved conversations for logged-in users). Structured tools over published DB records (news/jobs/calendar/education/schemes/videos/ads), district/qualification/intent detection, EN/BN language detection, source cards on every answer, optional OpenAI-compatible provider via `AI_API_KEY/AI_MODEL/AI_BASE_URL` (fallback: grounded extractive answers). Document Q&A via `job_slug` context using extracted PDF excerpts (`official_documents`).
- **Bengali:** Full UI dictionary for chrome/pages; dynamic records carry `title_bn/summary_bn + translation_status`; pipeline (`/api/admin/translate-pending`) fills them only when an AI provider succeeds; Bengali pages show a **translation-pending notice** on untranslated records instead of silently presenting English. Coverage dashboard in Admin (`/api/admin/translation-coverage`).

## Logo
Official artwork is implemented as a scalable SVG in `frontend/components/Logo.tsx` (gradient TI monogram + Tripura outline derived from the verified state boundary; lockup = mark + "TRIPURA INDEX" — the `tripuraindex.in` line from the artwork is intentionally excluded). Used in: header (mark, 40px), footer (full lockup, light), favicon (`app/icon.svg`), PWA manifest, loading screen. To swap in a raster original later, drop it at `frontend/public/logo-official.*` and update `Logo.tsx`/`icon.svg` — no layout changes needed.

## Data / sources (verify robots/terms before enabling)
tripura.gov.in, TPSC, TRBT, Tripura University, Employment Directorate, North East Now (Tripura), The Sentinel. Collectors: RSS → permitted HTML metadata; PDFs via PyMuPDF (+evidence excerpts); confidence-based publish/quarantine; SSRF guard on source URLs; per-source runs logged in Admin.

## Env (see `.env.example` — never commit secrets)
`DATABASE_URL` (SQLite dev / Supabase Postgres prod), `JWT_SECRET`, `ADMIN_EMAIL/PASSWORD`, `AI_API_KEY/AI_BASE_URL/AI_MODEL` (optional), `YOUTUBE_API_KEY` (optional; RSS fallback), `YOUTUBE_CHANNEL_IDS`, `ENABLE_SCHEDULER/SCHEDULE_MINUTES/YOUTUBE_SYNC_HOURS`, `NEXT_PUBLIC_API_URL/API_INTERNAL_URL/NEXT_PUBLIC_SITE_URL`, analytics/Search-Console tokens (optional).

## Tests
`cd backend && pytest tests -q` · `cd frontend && npm run build`. Live-verified in v2 upgrade: boundaries (8), district dashboard, calendar (T-TET 2026 closing 2027-01-05), YouTube RSS sync (30 videos), og:image backfill (40/40 publisher articles), Ask EN/BN (jobs/news/district/no-data), restaurant removal (404 + redirects).

## Authentication (email + Google + Apple)
Email/password is built in. Social sign-in activates automatically once client IDs are set — buttons show a "not configured" state until then (never fakes success):
- **Google (free):** Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Web client → add authorised origins `https://tripuraindex.in`, `http://localhost:3000` → set `GOOGLE_CLIENT_ID` + `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (same value) on backend & frontend, rebuild frontend. Backend verifies ID tokens via Google tokeninfo (audience-checked).
- **Apple (paid):** Apple Developer Program ($99/yr) → Services ID (e.g. `in.tripuraindex.web`) with return URL `https://tripuraindex.in/auth/apple/callback` + domain verification → set `APPLE_CLIENT_ID` + `NEXT_PUBLIC_APPLE_CLIENT_ID` (same value), rebuild. Backend verifies tokens against Apple's JWKS.
- **Password reset:** `/forgot-password` → `/reset-password` (1-hour hashed tokens). Set `SMTP_HOST/PORT/USER/PASSWORD/FROM` to actually email links; without SMTP the endpoint still responds generically (no account enumeration).
All accounts are **free**; browsing/news/jobs/calendar/districts never require sign-in.

## Deployment
Frontend/backend deploy independently (Dockerfiles). Set Postgres `DATABASE_URL`, secrets, site URL; enable scheduler or external cron (collectors, YouTube 2h, expiry daily); submit sitemaps (incl. video/news) to Search Console/Bing; HTTPS at edge. Backups: Supabase PITR or DB volume snapshot. Lighthouse: run against production build (`npx lighthouse https://tripuraindex.in`) — not executed in the dev sandbox (no Chrome available); first-load JS ≈102kB max route in build output.
