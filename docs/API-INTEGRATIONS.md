# API & Integration Status — Tripura Index

Last verified during the production-readiness upgrade (local dev instance). "Working" means exercised against the live service in this environment.

| Integration | Status | Details / quota / terms |
|---|---|---|
| Google Sign-In | **Owner's Google OAuth client configured** | Direct Google flow uses the exact downloaded client credentials and its registered localhost callback. Durable one-use state, browser binding, PKCE, signed ID-token verification and password-confirmed linking protect app sessions. Neon-hosted mode remains optional; see [Google setup](GOOGLE-AUTH.md). |
| Sign in with Apple (server flow) | **Implemented — awaiting owner credentials (paid)** | `GET /api/auth/apple/login` → Apple (form_post) → `POST /api/auth/apple/callback`; client secret minted ES256 from `APPLE_TEAM_ID/KEY_ID/PRIVATE_KEY`; ID token verified vs Apple JWKS; relay emails supported. JS popup endpoint retained. Needs Apple Developer Program + Services ID. |
| Email/password auth | **Working** | Register/login/logout, PBKDF2-600k (+legacy verify), lockout after 5 fails (15 min), login rate-limit, HttpOnly `ti_session` cookie (Secure in prod) + Bearer fallback. |
| Email verification | **Implemented — delivery needs SMTP** | 24h hashed tokens, `/verify-email`; sending requires `SMTP_*`. `EMAIL_VERIFICATION_REQUIRED=true` to enforce. |
| Password reset | **Implemented — delivery needs SMTP** | 1h hashed tokens, enumeration-safe forgot endpoint. |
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
