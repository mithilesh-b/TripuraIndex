# News and recruitment update investigation

Investigated locally on 20 December 2026. Source polling and page refresh are separate: publishers are checked on the persisted two-hour schedule; open pages check the application's database-backed feeds every minute while visible.

## Confirmed causes

- **Queue starvation:** the worker looked only at the first 200 ready tasks and checked their resource/domain leases with individual database reads. A large recruitment backlog from busy hosts could hide every later publisher. The initial audit found 508 pending tasks. All five requested news publishers' last successful activity was still dated 19 December, while some recruitment workers had run on 20 December.
- **Excessive remote database round trips:** queueing/rechecking hundreds of resources issued queries per URL inside the global ingestion write lock. This became expensive after moving the database from local SQLite to Neon.
- **Slow supporting reads:** district counts and district labels on public feeds also performed repeated per-record queries. The jobs page waits for its district metadata alongside the job list.
- **Old-first job ordering:** jobs were ordered by ascending deadline, putting historical closed notices ahead of newly collected vacancies.
- **Undated news ordering:** all dated articles appeared before every undated article, regardless of when an undated article was collected.
- **Hidden feed errors and incorrect filters:** the news page presented failed API requests as an empty database, and category links opened article-detail paths instead of listing filters.
- **No automatic refresh:** an already-open page retained its original server-rendered data, and homepage sections fetched only once.
- **Interrupted runtime:** the live backend timed out during diagnosis; restarting it restored public API responses. QStash has credentials but no public backend callback origin, so collection still depends on the local backend remaining available.

## Changes

- Exclude leased domains in the task-selection query before selecting a task. Remove the 200-candidate visibility limit, prioritize discovery and unseen documents over historical rechecks, and rotate equally ranked work toward the least recently completed source. Preserve global worker limits, domain leases and stale-owner fencing.
- Batch active-task/deduplication lookups and discovery resource lookups. Continue to use atomic identities, revisions and transactions; existing pending work is retained.
- Run local collection with four domain-limited workers in bounded batches. Allow up to 60 seconds of scheduler startup delay rather than missing the initial run after a one-second delay.
- Show newest job records first. Sort news using its publication timestamp, falling back to creation time when unknown, without assigning a fabricated publication date.
- Correct news category URLs and retain the category when searching. Display an API failure separately from a genuinely empty result.
- Refresh visible news/jobs/home pages and loaded homepage sections every 60 seconds and on return to the tab. Retain current content during refresh; abort obsolete/unmounted requests.
- Bound server-side API reads to 18 seconds overall and retry a transient GET failure once. Add PostgreSQL connection timeouts, keepalives and connection recycling.
- Batch public district counts into four queries, deduplicating primary/junction links, and load district labels once per news/jobs response.

## Verification

- 72 backend tests passed, including a 205-task busy-domain backlog, bounded query counts, idempotent bulk queueing, source rotation, unseen-document priority and feed ordering.
- After batching public feed/district reads, all 10 focused API tests passed, including the four-query district-count check and duplicate primary/junction attribution. These overlap the full suite and are not 10 additional unique tests.
- Production frontend build passed.
- 24 frontend integration tests passed, including visible feed failures, a recovered temporary failure, valid news filters, skeleton streaming and existing recruitment filters/pagination.
- An isolated browser test changed mock news and job feeds, advanced the browser clock by one minute, and confirmed that both listings displayed the changed records without manually reloading. No fixture records were written to the live database.
- Live news/jobs APIs returned HTTP 200 with database-backed records after restart. An early recovery check returned 289 published news articles and 152 published job notices; these are audit counts, not fixed product totals.
- A subsequent database check confirmed that all five requested news publishers' source activity advanced to 20 December, with new document-discovery tasks queued. A successful discovery scan does not itself mean that new article records have finished processing.
- After the final worker-priority changes, published news increased from 289 to 294 and the public API returned 294. News item timestamps confirmed that these were newly materialized records, not just successful listing requests. Published jobs remained at 152 in that check; no new verified vacancy was invented to increase the count.
- Both actual local listing pages returned HTTP 200 and contained the slugs of records read directly from the live API.
- Final post-restart check: published news reached **326**, up from the initial **289**. `/api/news?limit=60` returned 60 records in 1.70 seconds; `/api/jobs?limit=20` returned 20 of 152 notices in 1.59 seconds; `/api/districts` returned all eight districts in 0.89 seconds. All three returned HTTP 200. These are individual local measurements, not a performance guarantee.

## Remaining operational requirements

The backend must remain running for local scheduled collection. After deployment, configure the real public HTTPS backend origin and sync QStash schedules for cloud dispatch; QStash does not host the Python backend.

Unverified or conflicting job observations remain pending editorial review. Some publishers still block automated access or provide unusable landing pages, and TinyFish extraction permissions remain unavailable. These restrictions are reported rather than bypassed; a publisher-approved feed/API or provider configuration is required for those sources. Existing archived/expired notices are not relabeled as new openings.
