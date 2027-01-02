# Tripura Index frontend (Next.js 16)

This is the separate Next.js 16 version of `../frontend`. It retains the same routes, content, assets, layout, and design. Dependencies are pinned in `package.json` and `package-lock.json` so installs are reproducible.

## Run locally

Use Node.js 20.9 or newer. Start the backend using the instructions in the repository README, then run:

```powershell
cd frontend2
npm ci
Copy-Item .env.example .env.local
npm run dev
```

The app uses port 3000, matching the existing backend and OAuth settings. To run it alongside `../frontend`, use `npm run dev -- -p 3001` and allow port 3001 in the backend CORS and OAuth settings for features that call the API from the browser.

## Verify

```powershell
npm run build
npm run typecheck
npm test
```

Run the build before the tests. The tests start an isolated API fixture and exercise the production server.

The repository's existing Docker Compose service still points to `../frontend`. To try this version in Docker, use `frontend2/Dockerfile` as the frontend build context.

## Vercel Services deployment

The root `vercel.json` deploys this app as the `frontend2` service at `/`. Server-side code calls the backend through the runtime service binding `BACKEND_URL` (`lib/api.ts`, `/api/home/*`, `/api/news-image/*`). Browser code and OAuth callbacks use same-origin `/api/*` in production, which the root rewrite sends to the `backend` service; therefore do **not** set `NEXT_PUBLIC_API_URL` in the production/Vercel build environment. Local development keeps `NEXT_PUBLIC_API_URL=http://localhost:8000`. The Next.js-only routes `/api/home/*`, `/api/news-image/*` and `/api/auth/callback/*` have more-specific root rewrites to `frontend2` ahead of the backend `/api/*` catch-all.

## Audience analytics

`components/AnalyticsTracker.tsx` sends one lightweight first-party pageview beacon to `POST {NEXT_PUBLIC_API_URL}/api/analytics/collect` on public navigation (same-origin `/api/...` in production). It stores only a random visitor ID (`localStorage` key `ti_vid`) and a 30-minute session ID (`sessionStorage` key `ti_sid`), sends external referrer host and UTM parameters, and skips visitors sending DNT/GPC. Admin, API, auth and asset paths are not tracked. Set `NEXT_PUBLIC_ANALYTICS_ENABLED=false` to disable the beacon. Privacy details are published at `/privacy`; aggregate reports appear in the standalone admin app.
