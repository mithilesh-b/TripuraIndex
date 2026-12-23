# API & Integration Status — Tripura Index

Last verified during the production-readiness upgrade (local dev instance). "Working" means exercised against the live service in this environment.

| Integration | Status | Details / quota / terms |
|---|---|---|
| Google Sign-In | **Configured when credentials are present** | Direct Google OAuth authorization-code flow: durable one-use state, browser binding, PKCE, signed ID-token verification and HttpOnly session. Neon-hosted mode remains optional; see [Google setup](GOOGLE-AUTH.md). |
| Facebook Login | **Implemented — awaiting owner credentials** | `GET /api/auth/facebook/login` → Facebook OAuth → `GET /api/auth/facebook/callback`; backend-only app secret, one-use browser-bound state, Graph API profile/email exchange, scopes `email,public_profile`. Needs `FACEBOOK_CLIENT_ID/SECRET`. |
| Email/password auth | **Removed** | No registration, login, password reset, email verification or Apple sign-in. The site accepts Google and Facebook OAuth only; `/api/auth/providers` reports `email: false`. |
| Account linking | **Working** | Signed-in users can link Google and Facebook from `/account` without a password. Verified provider email adopts an existing account and clears any legacy password hash. |
| Requested news/recruitment sources | **Registered, two-hour polling** | Durable queue, HTTP validators, document rechecks, duplicate identities and semantic revisions. Inngest optional until keys are supplied. [Ingestion setup](INGESTION.md). |
| News publishers (nenow.in, sentinelassam.com) | **Disabled by default** | Requires a rights and terms review before enabling. Automatic collection does not reuse publisher descriptions or images. |
| Recruitment PDFs | **Working** | PyMuPDF extraction + evidence excerpts; Tesseract OCR available in Docker image for scans (fields never invented when unreadable). |
| OpenStreetMap tiles + district GeoJSON | **Working** | Tiles © OSM contributors (fair-use: self-host/configure tile provider at scale). Boundaries: india-maps-data (Census/LGD-derived), attribution in UI. |
| AI provider (summaries/translation/Ask) | **Implemented — awaiting free-tier key** | OpenAI-compatible adapter (`AI_API_KEY/BASE_URL/MODEL`); without key: extractive grounded fallback, translation stays `pending` (honest BN-pending notices). Free tiers vary by provider — check quotas. |
| SMTP email delivery | **Unavailable until configured** | Set `SMTP_HOST/PORT/USER/PASSWORD/FROM` (any free-tier SMTP relay). |
| Web push notifications | **Stored, not sending** | Preferences/endpoints in DB; delivery needs a push service + VAPID keys. In-app notification list works. |
| Payments (ad plans) | **Unavailable (by design v1)** | Manual verification; add gateway later. No paid dependency introduced silently. |
| Database (Neon PostgreSQL) | **Working** | Primary database connected; migrated 7,478 rows, with ingestion history retained. Redis cache and QStash integration status are documented in [cloud setup](CLOUD-INTEGRATIONS.md). |
| Analytics / Search Console / Bing | **Optional env-gated** | `NEXT_PUBLIC_GA_ID`, verification tokens in env only. |

## Search discovery

Set `NEXT_PUBLIC_SITE_URL` on the frontend to the canonical HTTPS origin. Use `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` on the frontend if verifying ownership with HTML meta tags.

The main sitemap reads public records from the existing API and can use its optional server-side Redis cache. The Google News sitemap includes qualifying recent original reporting when available. The site also serves a headline feed at `/rss.xml` and a source directory at `/llms.txt`. Discovery routes use the existing ingestion pipeline and require no additional scheduling or extraction credentials.

After deployment, verify that `/robots.txt`, `/sitemap.xml` and `/news-sitemap.xml` are reachable on the canonical host. Submit the main sitemap in Search Console and Bing Webmaster Tools after verifying site ownership. The News sitemap can be submitted to Google when the site publishes original reporting.

## Free-tier watch-outs
- Google OAuth: free, no quota for sign-in; ID-token verification via tokeninfo/JWKS is not quota'd like Data API.
- OSM public tile servers: fair-use only — do not bulk-harvest; use a tile provider/extract for production scale.
- AI free tiers: rate/token limited; app degrades gracefully (extractive fallback) when unavailable.
