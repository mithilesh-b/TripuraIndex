# Tripura Index — Editorial Desk (admin app)

Standalone Vite + React 19 + TypeScript SPA for managing Tripura Index content, advertisements, sources, users and maintenance tools.

The existing `frontend2/app/admin/page.tsx` remains in place for compatibility; this app is the full editorial panel.

## Run

```powershell
cd admin
npm install
npm run dev       # http://localhost:3020 (strict port)
# or production build:
npm run build
npm run preview   # http://localhost:3020
```

Use `http://localhost:3020` (not `127.0.0.1`) so the `ti_session` cookie set by the backend on `localhost` is shared. The backend defaults to `http://localhost:8000`.

Optional build-time overrides:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8000` | Backend API origin |
| `VITE_SITE_URL` | `http://localhost:3000` | Public site link in the UI |

## Authentication

- The admin login screen accepts **email + password** (`POST /api/auth/admin/login`). Only accounts with the `admin` role and a stored password hash can sign in. Create or reset an admin password with:
  ```powershell
  cd backend
  $env:DATABASE_URL="sqlite:///./tripura_index.db"   # or the production Postgres URL
  ..\.venv\Scripts\python.exe scripts\set_admin_password.py --email admin@example.com
  ```
  The script hashes the password with PBKDF2-HMAC-SHA256 before storing it; never put a plaintext password in the repository.
- Google OAuth remains available as a fallback on the admin login screen when configured (`/api/auth/google/login?next=/admin`).
- The backend stores the session in an HttpOnly `ti_session` cookie. The SPA calls `POST /api/auth/session` with `credentials: 'include'` and never reads or stores a token; no token is placed in a URL.
- Login attempts are rate-limited per IP (10/minute) and failed logins return a generic error.
- Every `/api/admin/*` endpoint enforces the `admin` role server-side (401 anonymous, 403 non-admin). The SPA shows an access-denied screen for signed-in non-admin users.
- For Google sign-in, the backend redirects admin sign-ins to `${ADMIN_URL}/auth/complete?next=/admin`. Set `ADMIN_URL` in `backend/.env` to this app's origin (`http://localhost:3020` locally; the deployed admin origin in production). The SPA's `/auth/complete` route confirms the cookie session and opens the dashboard.
- CORS allows the local admin origins and `ADMIN_URL` with credentials; `VITE_API_URL` must match the origin where the cookie is set.
- Public site sign-in remains Google/Facebook OAuth only; `/api/auth/login` and public registration/reset endpoints stay disabled.

## What it manages

- **Dashboard** — overview counts, pending moderation, translation coverage, ingestion health and recent logs.
- **Analytics** — first-party audience overview: pageviews, unique visitors, sessions, bounce rate, daily trend chart, top pages, referrer hosts/categories, UTM campaigns, geo locations (countries/regions/cities), devices/browsers/OS/languages and recent visits. Visitors sending DNT/GPC and bots are skipped; no raw IPs, user agents or visitor identifiers are stored or shown. Reports come from `/api/admin/analytics/overview` with the admin role.
- **Content** — News (including stored publisher image fetch/upload/remove with credit), Jobs (deadline calendar sync), Education, Schemes, Events, Tourism.
- **Advertising** — Advertisements (status, plan, placement, validity, advertiser linking) and Advertisers.
- **Sources & pipeline** — Sources (add/edit/toggle/collect/delete), Ingestion status/queue/retry, Moderation queue for pending news/jobs/ads.
- **Quality** — Translation coverage and `translate-pending`, SEO audit, calendar sync, publisher image backfill, sitemap counts.
- **Taxonomy** — Districts, Categories.
- **System** — Users & roles (own account and last-admin protection), Logs.

All destructive actions require confirmation and are still checked by the backend (for example, referenced districts/advertisers/sources cannot be deleted).

## Tests

```powershell
npm run typecheck
npm run build
npm test
```

`tests/contracts.test.mjs` verifies every API route the SPA calls exists in the backend, cookie-only session handling (no localStorage/sessionStorage), admin email/password and OAuth sign-in, admin-role gating, sidebar-to-page coverage and CRUD endpoint configuration.
