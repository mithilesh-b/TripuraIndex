# Connected ingestion services

Credentials are stored only in the ignored `backend/.env`. Examples and application status responses contain configuration names and readiness flags, never secret values. The original SQLite database and its backups are retained.

## Current implementation

| Service | Role | Verified locally |
| --- | --- | --- |
| Neon PostgreSQL | Primary application database, ingestion queue, identities, revisions and provenance | TLS connection, schema creation and migration completed; running public APIs read Neon |
| Upstash Redis REST | Shared cache for public recruitment category counts, 60-second TTL | Authenticated ping and namespaced set/get/delete succeeded; failures fall back to database reads |
| Upstash QStash | Signed HTTP callbacks, durable outbox delivery, retry and scheduled dispatch | API authentication and both signing keys match the account; SDK callback verification and delivery tests pass; public callback URL still required |
| TinyFish | Opt-in public listing-link extraction through `adapter=tinyfish` | Account API authentication succeeded; live extraction returned HTTP 403, so provider extraction permissions/billing need attention |

Inngest remains supported as an alternative. Exactly one cloud dispatcher is selected. With QStash credentials configured but no public callback origin, `INGESTION_ENGINE=auto` keeps the local scheduler running against Neon; it does not attempt to publish jobs to localhost.

For Docker Compose, explicitly load the backend configuration during interpolation: `docker compose --env-file backend/.env up --build`. This passes the supplied Neon URL and service credentials through the backend's environment settings; the frontend receives no secrets. Docker build/runtime verification still requires a Docker-enabled host.

## Groq AI

Set `AI_API_KEY` to the Groq API key and `AI_MODEL` to an available model (the locally verified model is `openai/gpt-oss-20b`) in `backend/.env` or the backend host's secret manager. Keep `AI_BASE_URL=https://api.groq.com/openai/v1`. The backend reads `AI_API_KEY`; setting `GROQ_API_KEY` alone does not configure the app. Never expose the key through a `NEXT_PUBLIC_*` variable or frontend environment.

`POST /api/ask` uses the provider when it has retrieved evidence, and reports `"provider": true` when the model answered. When the provider is unavailable, the endpoint retains its grounded local-answer fallback. Local verification confirmed a successful response through `/api/ask` with evidence.

## Database migration

The first migration copied **7,478 rows across 37 tables**, including **468 ingestion records**, into the empty Neon database. It also added one migration audit log. An older notification preference referenced a missing user because SQLite had not enforced foreign keys. Its preference data was preserved, its optional user link was cleared in Neon, and the original link was retained in the audit log. The local database was not modified by migration.

The reusable command, run from `backend/`, is:

```powershell
& '../.venv/Scripts/python.exe' -m app.utils.migrate_database
```

It is for an initial SQLite-to-PostgreSQL transfer with writers stopped. It skips identical primary keys, verifies table counts, repairs only invalid nullable relationships with an audit trail, and aborts on conflicting existing rows or missing required parents. It does not overwrite the running Neon database to force synchronization. Once Neon has received new collection updates, do not use an old SQLite snapshot as an incremental replication source.

## Activate QStash after deployment

Set the deployed backend origin in `backend/.env` or your host's secret manager:

```dotenv
INGESTION_ENGINE=auto
ENABLE_QSTASH=true
QSTASH_CALLBACK_BASE_URL=https://your-public-backend.example
```

The origin must be HTTPS, publicly reachable, and contain no path or credentials. Restart the backend. Log in as admin and click **Sync cloud schedules**, or send an authenticated POST to `/api/admin/ingestion/cloud/sync`. Stable schedule IDs prevent duplicate cron schedules when setup is repeated.

Two schedules are created: dispatch every five minutes and maintenance daily. Persisted source intervals still limit source scans to every two hours by default. Sync must complete for automatic cloud scheduling; the public URL and callback round trip cannot be verified from localhost alone.

Callbacks:

- `POST /api/internal/qstash/dispatch`
- `POST /api/internal/qstash/execute`
- `POST /api/internal/qstash/maintenance`

The official SDK validates the raw request body, signature, expiry and configured destination URL against the current/next signing keys. Modified, expired, missing or wrong-destination signatures are rejected. The execution payload contains only a task ID, never arbitrary source URLs or credentials. Database ownership fences, a global four-worker limit and per-domain leases make redeliveries safe. Busy/retrying workers return 503 with Retry-After. Outbox tasks are acknowledged only after QStash accepts the corresponding message; failed sends retain the same deduplication ID. Stale deliveries are eligible for rescue after 15 minutes.

QStash is a dispatcher, not the Python host. Keep the backend available and configure its host request-duration limits for document/OCR work. QStash's plan response timeout may expire before a long task finishes; database leases prevent a redelivery from overwriting an active worker. Monitor provider dead letters alongside the database task state.

## TinyFish

Set `TINYFISH_API_KEY`, `TINYFISH_ENABLED=true` and `TINYFISH_DAILY_LIMIT` (default 10). Select `adapter: "tinyfish"` for a source through the authenticated source-settings API. Normal HTTP and local Chromium collection remain the default and do not consume TinyFish runs.

Each provider run requests only visible listing titles and URLs, with at most ten agent steps and a 90-second server-side limit. A persistent daily budget applies across replicas. Interrupted runs are cancelled when a run ID was received. Returned links pass through the existing source allowlist, public DNS, robots and document parsers before becoming records. Provider output alone does not publish inferred vacancy facts.

The source is first checked with the normal HTTP reader. Denied access, browser verification and CAPTCHA blocks are not sent to another provider to bypass them. Do not enable TinyFish as a workaround for the currently blocked Tripura Job Portal. An approved publisher feed/API remains necessary there. HTTP 401/402/403 is a visible configuration/billing block, not an automatic retry loop. The supplied key currently succeeds for account reads but returns **403 for extraction**; enable the necessary run access in the TinyFish account before expecting live extraction to work.

## Verification

The integration release passed 49 backend tests, the frontend production build, and all 21 frontend tests. Tests include current/next QStash signing keys, body tampering, expiry, wrong destination, repeated delivery even at worker capacity, outbox failures, stable schedule IDs, Redis fallback/namespacing, TinyFish SSE parsing and persisted quotas, and repeatable migration with an orphaned optional reference.

The PostgreSQL move also exposed an old calendar read path that synchronized every job and queried events individually on each GET. Calendar reads now use three batched queries (four with a district filter), preserve corrected previous dates, and perform no writes; an added regression test covers these properties. Runtime health is available at both `/api/health` and `/health`.

Live checks confirmed Neon, Redis and QStash authentication and matching signing keys. Public cloud callback delivery is pending the backend URL. TinyFish run access remains blocked by HTTP 403. No unverified cloud schedule or extraction success is claimed.

Final live verification confirmed source table counts are preserved, the running status reports `postgresql`, the local scheduler is running, and public news/jobs/calendar and authenticated admin endpoints return 200. Redis contains the category response generated by the public API. The calendar request took 1.15 seconds in this check. Unauthenticated admin status returned 401, and schedule setup correctly returned 409 while its required public backend origin is missing. A scan of tracked/publishable source files found none of the supplied secret values.

References: [QStash signatures](https://upstash.com/docs/qstash/howto/signature), [QStash schedules](https://upstash.com/docs/qstash/sdks/py/examples/schedules), [TinyFish endpoints](https://docs.tinyfish.ai/tinyagent/api/agent/endpoints.md).
