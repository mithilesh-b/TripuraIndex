# Tripura Index task checklist

Reviewed 21 December 2026.

Status is based on source code, live local API checks and database audits.
Checked means implemented and locally verified where stated; production validation
is listed separately. The supplied Neon/Upstash/TinyFish credentials are configured;
production hosting and provider-side permissions remain separate checks.

## Current status

- The homepage uses responsive recruitment cards, shared Poppins section headings and text-only Top stories. The lead, sidebar and additional news use the same ranked selection.
- Government category links open the full paginated published inventory. Verified active applications remain an optional filter. The state recruitment portal and DRDO vacancy pages supplement the original 11 sources. Other official links provide access to boards whose imports are unverified or unavailable.
- Collection for the 11 requested source profiles, duplicate prevention, change history, Neon storage and Redis caching are implemented. Some sources still need access or content review, as listed below.
- Google sign-in now uses the owner's downloaded Google OAuth client directly, with the exact callback URL registered in its JSON. Neon-hosted mode remains optional. Completing consent with a real Google account remains pending.
- The production frontend build, 95 backend tests and 33 frontend tests passed. Chromium checks covered 360, 390, 768, 1024 and 1440 px, consistent Poppins headings, text-only Top stories, keyboard navigation and image updates on refresh.
- The local API now reads backend/.env when no database override is supplied. The running website displayed published Neon records in both government categories. A category badge can lag its listing by up to 60 seconds during ingestion.
- Public deployment, cloud scheduler callbacks and the remaining provider setup are still pending. Verification above describes completed checks, not continuous monitoring or a production launch.

## Implemented

- [x] Homepage, shared design styles, responsive layouts and dark mode.
- [x] Diagnose stale news/jobs feeds; fix queue starvation, batch remote queue queries, newest-first ordering, news category links, visible feed errors and automatic page/section refresh. See [freshness investigation](docs/DATA-FRESHNESS.md).
- [x] Verify resumed live collection: published news increased from 289 to 326 during recovery; news/jobs APIs and actual listing pages returned database-backed content. Browser checks confirmed automatic updates without manual reload. Final full-list API checks completed in under two seconds each locally.
- [x] Batch public district counts and feed district labels; all 10 focused API checks pass after this optimization, including duplicate-safe counts in four queries.
- [x] News listings, detail pages and metadata collectors.
- [x] Job listings, detail pages and recruitment PDF extraction.
- [x] Recruitment calendar with filters and calendar export.
- [x] District dashboards, boundary map and Explore Tripura map.
- [x] Education, government schemes and events pages/API routes.
- [x] Search across published content.
- [x] OAuth-only authentication (Google + Facebook), account management, social account linking and bookmarks; email/password, password reset, email verification and Apple sign-in removed.
- [x] Admin dashboard, source controls, moderation and manual records.
- [x] Advertisement submissions, listings, enquiries and event tracking.
- [x] Ask Tripura Index, streaming answers, bilingual UI and optional AI/translation integration.
- [x] Configure Groq-backed AI with the backend-only `AI_API_KEY` and verified `openai/gpt-oss-20b` model; confirm the website `/api/ask` endpoint uses the provider. `GROQ_API_KEY` alone is not read by `backend/app/ai.py`.
- [x] Backend `.env` file with credential fields, covered by the existing Git ignore rule.
- [x] Page and section skeleton loading, responsive placeholders, reduced-motion support and retry states for client data loading.
- [x] Recruitment category cards, category/search/district filters, active counts, notification pagination and trending shortcuts on the jobs page and homepage.
- [x] Durable ingestion and admin APIs for 11 source profiles, identity-based duplicate prevention, retries, PDF/browser extraction and semantic change history.
- [x] Local background collection every two hours; Inngest orchestration code ready for credentials and endpoint sync.
- [x] Regression coverage includes pagination refresh, obsolete workers, browser-verification detection, authentication and cloud integrations; latest results are recorded above.
- [x] Local backend launcher loads backend/.env consistently and uses the workspace virtual environment; README startup instructions corrected.
- [x] Docker uses a persistent database volume and a non-root backend user; image/deployed volume validation remains pending.
- [x] Replace the local placeholder JWT secret with a generated private value; existing sessions need to sign in again after restart.
- [x] Reconcile the reviewed job-fair duplicate backed by identical official PDF bytes, preserve both histories, and archive the unpublished extra record.
- [x] Verify the local scheduler and authenticated APIs; audit 449 ingested records with zero canonical conflicts among non-archived records at that audit; check database backup integrity.
- [x] Connect Neon PostgreSQL and migrate 7,478 rows across 37 tables, including 468 ingested records, with an audit trail for one invalid optional relationship.
- [x] Integrate Redis public category caching, QStash signed callbacks/outbox/schedule setup, and a bounded opt-in TinyFish adapter. Verify provider credentials and Redis operations.
- [x] Verify cloud integration regression tests and confirm current and next QStash signing keys match the account.
- [x] Implement Google sign-in through the provided Neon Auth endpoint, browser-bound one-use callbacks, verified JWT exchange, and passwordless linking of existing accounts.
- [x] Import the owner's exact downloaded Google OAuth credentials; select direct Google authentication, implement its registered frontend callback, durable PKCE/nonce/state handling, verified ID tokens, explicit account linking and cookie-to-token completion. Keep optional Neon mode and existing accounts available.
- [x] Direct Google release: 89 backend tests, 26 frontend tests and production build pass. Live Google redirect/callback bridge, cancellation, forged-state rejection, protected session exchange and provider signing-key access verified; credential scan found no Google secret in publishable files or browser bundles.
- [x] Google integration verification: 65 backend tests, frontend production build and all 21 frontend tests pass, plus 17 final focused checks. A browser click on Continue with Google reaches Google's authorization page through Neon; forged callbacks are rejected and existing accounts are preserved.

## Remaining launch work

- [ ] Confirm `ADMIN_EMAIL` matches the owner's Google/Facebook email so the admin role is granted on OAuth sign-in.
- [ ] Complete Google consent with a listed test user; before production, register deployed callback URLs and configure the intended Google audience. The owner's client credentials are configured in the private backend environment; see [Google setup](docs/GOOGLE-AUTH.md).
- [ ] Add Facebook app credentials (`FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_CALLBACK_URL`) and register the production callback as a Valid OAuth Redirect URI in the Facebook app, then verify a live Facebook sign-in.
- [ ] Supply the public HTTPS backend origin, sync QStash schedules, and verify a real cloud callback after deployment. Inngest credentials are only needed if choosing Inngest instead.
- [ ] Enable TinyFish extraction permissions/billing: account reads authenticate, but the live run endpoint currently returns 403.
- [ ] Obtain a publisher-approved feed/API for tripurajobportal.com (browser verification currently blocks collection); jobstripura.com currently serves an empty landing redirect and needs a usable source URL/feed.
- [ ] Review secondary job observations, unresolved/scanned documents, pending records and older publisher images before launch.
- [ ] Run Bengali translation after AI setup and review translation coverage and content quality.
- [ ] Validate production database access restrictions, backups/restore and deployment runtime. Neon connection and initial migration are complete.
- [ ] Check mobile/desktop layouts, navigation, forms, maps and authentication in a browser against deployment settings.
- [ ] Deploy frontend/backend with production URLs, HTTPS and secure cookies; verify scheduled collection, backups/restore and sitemap submission.

## Optional follow-ups

- [ ] Implement web push delivery; the current implementation stores subscriptions/preferences.
- [ ] Add a payment gateway if advertisement plans need online payment; current verification is manual.
- [ ] Configure analytics and search-engine verification tokens if needed.

References: [README](README.md), [integration status](docs/API-INTEGRATIONS.md),
[design guide](docs/DESIGN.md).
