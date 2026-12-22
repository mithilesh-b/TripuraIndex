# TripuraIndex.in — SEO / AEO / GEO Reverse-Engineering Report

**Audit date:** 19 December 2026
**Target site:** `TripuraIndex.in` (domain did not resolve at audit time — this report doubles as a *launch & outrank playbook*)
**Competitors reverse-engineered (11):** tpsc.onlinetripura.in · jrbtripura.com · recruitment.industriestripura.in · tripurajobportal.com · tripuracareer.in · jobstripura.com · tripuratimes.com · tripurachronicle.in · tripurainfo.com · tripurainfoway.com · jagarantripura.com

> **How this was built:** Every site was fetched live (raw HTML, `robots.txt`, `sitemap.xml`, child sitemaps, sample article pages, HTTP headers/TTFB, `llms.txt`, RSS/news sitemaps, JSON-LD blocks, headings, image alt coverage, word counts). Rankings were spot-checked with live SERP searches. No private data (GSC/Ahrefs/traffic) was used — everything below is reproducible from public signals. Scores are qualitative, based on on-page + technical evidence only.

---

## 1. Executive Summary (TL;DR)

| # | What we found | Why it matters for TripuraIndex.in |
|---|---|---|
| 1 | **The three "official" portals** (`tpsc.onlinetripura.in`, `jrbtripura.com`, `recruitment.industriestripura.in`) are **JavaScript-only SPAs with almost zero SEO**: 0 meta descriptions, 0 schema, 0 sitemaps, 0 robots.txt, 2–5 words of crawlable text. `jrbtripura.com` even has the **wrong `<title>` ("TripuraJobPortal")** and its `https://` apex returns 404 while only `www.` works. | Their content is *invisible* to crawlers. Whoever publishes clean, structured, HTML-first pages for TPSC/JRBT/Industries notifications will own the long-tail queries. |
| 2 | **`tripuracareer.in` is the SEO benchmark for job content.** Blogger-based, 278 posts, full article template (overview table → vacancy table → eligibility → age/salary → how to apply → official links → FAQ), `BlogPosting` + `FAQPage` JSON-LD, Person author, ~730–1,500 words, keyword-rich H2s. | This is the template to *beat*: it lacks `JobPosting` schema, `BreadcrumbList`, `dateModified`, is slow (TTFB ~2.1 s) and uses a legacy keyword meta tag. |
| 3 | **`tripuratimes.com` is the only site doing serious News SEO** (NewsArticle + NewsMediaOrganization schema, 150-item news sitemap, RSS, clean robots). **But it blocks every AI crawler** (`GPTBot`, `ClaudeBot`, `CCBot`, `Bytespider`, `Perplexity`-class bots etc.). | Massive **GEO** gap: Tripura Times will not be cited by ChatGPT/Claude/Perplexity. An AI-crawler-friendly site with Q&A content can take those citations. |
| 4 | **`tripurachronicle.in`** is the highest-volume news site (~160 sitemaps × 200 posts ≈ 30k+ posts, `NewsMediaOrganization` schema) but has a **homepage title "Homepage - Tripura Chronicle"**, **no meta description**, 5 empty `<h1>` tags, a 1.1 MB homepage, and its schema says the brand is **"insight India"**, not Tripura Chronicle. | It wins on volume, not on quality. Outrank it on branded/topic queries with clean titles, descriptions, and consistent entity naming. |
| 5 | **`tripurainfoway.com`** (oldest news portal) has **no meta description, no schema, no canonical, no OG, no sitemap at all**, no `lang` attribute, TTFB 2.45 s. **`tripurainfo.com`** timed out repeatedly (unreachable >60 s), uses `.aspx?intnid=…&title=…` query URLs and an SEOptimer-generated robots.txt. | Legacy authority, but the technical SEO is wide open. Beating them on content quality + speed is easy. |
| 6 | **`jagarantripura.com`** (Bengali WordPress news) has **no schema, no meta description**, 59/121 images with empty alt, its sitemap index lists **only taxonomies and users — post sitemap is missing (404)** — and its `llms.txt` is auto-generated garbage pointing to `srv1411106.hstgr.cloud` with "Hello world!" sample content. | The only real Bengali competitor is technically broken. A properly bilingual (EN + BN) TripuraIndex is a differentiator nothing else offers. |
| 7 | **`tripurajobportal.com`** is the newest, most "SEO-aware" job site (server-injected title/description/OG/JSON-LD per route, sitemap index, JobPosting schema) — **but it is an SPA** (job page HTML = 7 KB / 10 words), has only **6 jobs** in its sitemap, **empty** articles and news sitemaps, and a broken Bengali `alternateName` on home (`?????? ?? ???????`). | It proves the technical pattern works; it just has no content. Win by being HTML-first with 10× the content. |
| 8 | **`jobstripura.com` is a parked domain** (GoDaddy lander; `sitemap.xml` = 1 URL `/lander`; `robots.txt` has a quirky `LLM-Policy: /llms.txt`). | Not a competitor. Ignore it. |
| 9 | **Generic job SERPs are dominated by national aggregators** (freejobalert, 9curry, sarkari-naukri, fresherslive, news-views, examdial, etc.) for head terms like "Tripura govt jobs". The region-specific sites above mostly win **brand, entity and long-tail** queries. | Do not fight freejobalert for "Tripura govt jobs" on day one. Win (a) brand/entity terms, (b) post-specific long-tail ("CCRH Agartala JRF recruitment 2026"), (c) stage-specific terms (admit card / result / answer key / merit list), (d) Bengali queries, (e) "how to / what is" AEO questions. Then escalate to head terms. |
| 10 | **Nobody has an `llms.txt` (Jagaran's is broken), nobody handles AI crawlers well (one blocks them), nobody combines JobPosting schema + FAQ + tables + bilingual + fast HTML.** | That combination is the entire blueprint to rank above all of them. |

### Scorecard (public on-page/technical signals only, 0–10)

| Site | Type | Tech | Title/Meta | Schema | Sitemaps/Robots | Content depth | AEO | GEO | Overall |
|---|---|---|---|---|---|---|---|---|---|
| tripuracareer.in | Job portal | Blogger | 8 | 7 (BlogPosting+FAQ) | 7 | 8 | 8 | 6 | **8.0 — the one to beat** |
| tripurajobportal.com | Job portal | React SPA + injected head | 7 | 7 (JobPosting) | 5 (empty news/articles) | 1 | 4 | 4 | 5.5 |
| tripuratimes.com | News | ASP.NET | 6 | 7 (NewsArticle) | 8 | 7 | 4 | 2 (blocks AI) | 6.5 |
| tripurachronicle.in | News | WordPress | 3 | 6 | 8 | 8 (volume) | 4 | 5 | 6.0 |
| jagarantripura.com | Bengali news | WordPress | 4 | 1 | 2 (posts sitemap 404) | 6 | 1 | 1 | 3.0 |
| tripurainfo.com | News/info | ASP.NET (unreachable) | 3 | 1 | 4 | 6 | 1 | 1 | 3.0 |
| tripurainfoway.com | News | Apache/PHP | 4 | 1 | 1 (no sitemap) | 5 | 1 | 1 | 2.5 |
| recruitment.industriestripura.in | Official | PHP | 3 | 1 | 1 | 3 | 1 | 1 | 1.5 |
| tpsc.onlinetripura.in | Official | React SPA | 1 | 1 | 1 | 0 | 1 | 1 | 1.0 |
| jrbtripura.com | Official | Angular SPA | 1 | 1 | 1 | 0 | 1 | 1 | 1.0 |
| jobstripura.com | Parked | GoDaddy lander | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

---

## 2. Site-by-Site Reverse Engineering (evidence)

### 2.1 `tpsc.onlinetripura.in` — Tripura Public Service Commission (official)
| Signal | Observed |
|---|---|
| Homepage HTML | **727 bytes**, `<div id="root"></div>`, "You need to enable JavaScript to run this app." |
| Stack | Create-React-App bundle (`/static/js/main.859bb028.js`), `Cache-Control: no-store`, HSTS |
| Title | `Tripura Public Service Commission` (33 chars, only rankable element) |
| Meta description / keywords | **none** |
| Canonical / OG / Twitter | **none** |
| Headings | **none** (0 H1/H2) |
| Structured data | **none** |
| robots.txt | **404** |
| sitemap.xml | **404** |
| Crawlable words | **5** |
| TTFB | 0.66 s |

**Verdict:** Authority and brand demand are enormous (people search "TPSC admit card", "TPSC result"), but search engines see an empty page. Every TPSC notification/result/admit-card query is effectively un-served by the official site's HTML.

### 2.2 `jrbtripura.com` — Joint Recruitment Board, Tripura (official)
| Signal | Observed |
|---|---|
| Homepage HTML | **1,580 bytes**, `<app-root></app-root>` (Angular SPA) |
| Stack | Angular (runtime-es2015/es5, main-es2015), **IIS 10 / ASP.NET**, GA4 `G-C5TNJ768XH`, Razorpay checkout |
| Title | **`TripuraJobPortal`** ← wrong brand, left over from a template |
| Meta description / keywords / canonical / OG / schema | **none** |
| Headings / crawlable words | **none / 2** |
| robots.txt / sitemap.xml | **404 / 404** |
| Host bug | `https://jrbtripura.com/` → **404**; `https://www.jrbtripura.com/` → 200; `http://` → 200. Canonical host is misconfigured. |
| What Google *does* index | PDFs like `https://www.jrbtripura.com/assets/29-10-2026/Notification%20for%20Group-C%20Candidates.pdf` (seen ranking in SERP) |

**Verdict:** The only JRBT pages ranking are raw PDFs. Nobody owns the *interpreted* query ("JRBT Group C interview shortlist 2026", "JRBT LDC interview date"). That is TripuraIndex's biggest single opportunity.

### 2.3 `recruitment.industriestripura.in` — Dept. of Industries & Commerce recruitment portal (official)
| Signal | Observed |
|---|---|
| Homepage HTML | 33 KB, 477 words, PHP 8.2.37, Hostinger CDN (`hcdn`), `Cache-Control: no-store` |
| Title | `Recruitment - Dept. of Industries & Commerce, Govt. of Tripura` (62 chars) |
| Meta description / keywords / canonical / OG / schema / robots / sitemap | **none / none / none / none / none / 404 / 404** |
| Headings | `H1`s: **"Header"**, "How to Register", "How to Apply", "Hall Ticket Download"; `H2`: "DEPARTMENT OF INDUSTRIES & COMMERCE RECRUITMENT PORTAL" (typo in visible text: "INDUSTRIES" is misspelled as "INDUSTRES"), "CANDIDATE'S AREA", "HELP VIDEOS" |
| Links | 3 internal / 17 external (mostly social/YouTube help videos) |
| Images | 15, all with alt (good) |
| TTFB | 0.61 s |

**Verdict:** One page for a 48-post recruitment (seen in SERP: "Tripura Industries & Commerce Recruitment 2026 – 48 Posts"). No description, no schema, meaningless H1s, typo in the H2. Beatable with a single well-built article (tables + eligibility + FAQ + JobPosting schema).

### 2.4 `tripurajobportal.com` — Tripura Job Portal (new-age SPA)
| Signal | Observed |
|---|---|
| Homepage HTML | 5.3 KB, 15 words, React SPA (`#root`), `public, max-age=60, stale-while-revalidate=300`, HSTS, `hcdn` |
| Title | `Tripura Job Portal – Tripura & Northeast India Govt Jobs, Admit Cards & News` (76 chars — slightly over the ~60 char pixel limit) |
| Description | `Daily Tripura Government Jobs, TPSC, JRBT, Central Govt notifications, Admit Cards, Results, Answer Keys & Education News from Agartala.` (136 chars) |
| Robots meta | `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1` |
| Canonical | `https://tripurajobportal.com/` |
| OG/Twitter | Full set, `og:locale en_IN`, `og:locale:alternate bn_IN`, `og:site_name`, hero image 1200×675, 1600w WebP preload with `fetchpriority="high"` + srcset 400/800/1200/1600w |
| JSON-LD (home) | `Organization` (`@id #organization`, `alternateName` in Bengali, `areaServed: AdministrativeArea "Tripura, India"`, email) + `WebSite` (`inLanguage: [en-IN, bn-IN]`, `SearchAction` → `/search?q={search_term_string}`) |
| JSON-LD (job page) | `Organization`, `WebSite`, `SearchAction`, **`BreadcrumbList`**, **`JobPosting`** (+ `Organization`, `Place`, `PostalAddress`) |
| Job page HTML | **7 KB, 10 words** — title/desc/canonical/OG/JSON-LD are injected per-route, but the *body* is client-rendered |
| BUG | Home page Organization `alternateName` is mojibake: `"???????? ?? ???????"` (job page renders the correct Bengali `"ত্রিপুরা জব পোর্টাল"`) |
| robots.txt | `Allow: /`; Disallow `/admin/`, `/dashboard/`, `/unsubscribe`, `/reset-password`, `/api/`, `/search`; declares `sitemap.xml` + `sitemap-news.xml` |
| Sitemap index | 6 children: `sitemap-jobs.xml` (**6 URLs**, each with `<image:image>`), `sitemap-articles.xml` (**0 URLs**), `sitemap-categories.xml` (15 URLs: `/jobs`, `/jobs/tripura-government`, `/jobs/central-government`, `/jobs/private`, `/results`, `/admit-cards`, `/study-materials`, `/career-tips`, `/mock-tests`, `/blog`, `/category/private-jobs`, `/category/tripura-govt-jobs`, `/category/central-govt-job`), `sitemap-authors.xml`, `sitemap-pages.xml`, **`sitemap-news.xml` (0 URLs, 231 bytes — declared in robots but empty)** |
| `changefreq`/`priority` | categories: hourly/1.0, 0.9, daily/0.8 |
| Extras | `ads.txt` (200), `.well-known/security.txt` (200); `llms.txt` 404 |
| TTFB | 0.76 s |

**Verdict:** Copy the head-injection architecture (per-route title/desc/canonical/OG + JSON-LD in the raw HTML) and the JobPosting/BreadcrumbList schema. **Do not copy** the empty-body SPA rendering, the empty sitemaps, or the mojibake. With server-rendered HTML + real content you beat it within weeks.

### 2.5 `tripuracareer.in` — TripuraCareer.in (the SEO benchmark)
**Platform:** Blogger (Google `GSE` server), `/YYYY/MM/slug.html` URLs, `www.` canonical.

| Signal | Homepage | Article sample (`/2026/12/ccrh-agartala.html`) |
|---|---|---|
| Bytes / words | 122 KB / **1,769 words** | 94 KB / **731 words** |
| Title | `TripuraCareer.in – Jobs In Tripura, Agartala and Northeast India` (64) | `CCRH Agartala Recruitment 2026 – 03 JRF Walk-in Posts` (H1 exact match, year + post count + role) |
| Meta description | 130 chars, keyword-front-loaded | ~130, "RRIH Agartala (CCRH) invites applications for 03 Junior Research Fellow (Homoeopathy) posts." |
| Meta keywords | **Massive 40+ term list** (legacy, Google ignores it — but it is a ready-made keyword map, see §6) | none |
| Robots | `index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1` | same |
| Canonical | `https://www.tripuracareer.in/` | self-referencing |
| OG/Twitter | Full (title, desc, image, url, type, site_name) | Full `article` type, Blogger-hosted WebP image |
| H1 | **none on homepage** | exact-match title |
| H2s | 10 job-title H2s ("CCRH Agartala Recruitment 2026 – 03 JRF Walk-in Posts", "DME Tripura Recruitment 2026 – 36 Resident & Faculty Posts", …) + hubs ("Job Updates", "Qualification wise Jobs", "Tripura District Wise Jobs 2026–27 – All 8 Districts") | Overview / Vacancy Details / Educational Qualification & Experience / Age Limit & Remuneration / Walk-in-Interview Schedule & Venue / How to Apply / Important Web-Links / **Frequently Asked Questions (FAQs)** |
| JSON-LD | `WebSite` only | **`BlogPosting`** (headline, description, image, datePublished `+05:30`, author `Person "Tushar Paul"` → About page URL, publisher `Organization "TripuraCareer.in"` + logo) + **`FAQPage`** with 4 `Question`/`Answer` pairs that **mirror the visible FAQ section word-for-word** |
| Content template | — | Overview table (Organization, Advt. No., Post Name, Total Vacancies, Salary, Job Type, Selection Mode, Interview Date) → Vacancy table (Post / UR / OBC / SC / Total) → Qualification table → Age & Salary table → Schedule/Venue/Contact table → numbered How to Apply → Official links table (PDF download + official website) → FAQ (4 Q&A) |
| Images | 11 imgs, **9 missing alt** | 3 imgs, all alt |
| Internal links | 88 in / 6 out | — |
| Sections / labels | Latest Jobs, Admit Card, Results, Syllabus, Admission, Question Papers, Submit Job; qualification hubs (10th, 12th, ITI, Diploma, Graduate, PG, Engineering, Degree); **8 district hubs** (West/South/North Tripura, Sepahijala, Khowai, Gomati, Dhalai, Unakoti); dept labels (TPSC, JRBT, DME, AGMC, NIELIT, TIDC, NFSU, CCRH, TRESP, Industries & Commerce…) | — |
| robots.txt | `User-agent: * / Disallow: /search / Allow: / / Sitemap: https://www.tripuracareer.in/sitemap.xml` | — |
| Sitemap | Single `sitemap.xml`, **278 URLs**, clean (0 query strings), `lastmod` 2024-10-01 → **2026-12-18T17:02Z** (fresh), Blogger auto-generates it | — |
| Feeds | `/rss.xml` (200), `/atom.xml` (200), `ads.txt` | — |
| TTFB | **2.13 s** (slow) | — |
| Missing | No `JobPosting`, no `BreadcrumbList`, no `dateModified`/"Last updated", no hreflang, no IndexNow, no news sitemap | — |

**Verdict:** Copy the content template and FAQ-mirroring schema 1:1, then add what it lacks: `JobPosting` schema (Google Jobs), `BreadcrumbList`, visible "Last updated" + `dateModified`, faster hosting, image alt on every image, proper homepage `<h1>`, clean URLs.

### 2.6 `jobstripura.com` — parked
- Homepage: 114-byte JS redirect to `/lander`; `/lander` = GoDaddy "parking" lander (`window.LANDER_SYSTEM="PW"`), 711 bytes, no title.
- `sitemap.xml` = 1 URL (`/lander`). `robots.txt`: `Allow: /`, `LLM-Policy: /llms.txt`, `Sitemap: /sitemap.xml`. `/llms.txt` = 65 bytes.
- **Not a competitor.** Delete from your tracking.

### 2.7 `tripuratimes.com` — Tripura Times (news, ASP.NET WebForms)
| Signal | Homepage | Article sample |
|---|---|---|
| Bytes / words | 290 KB / 2,375 words | 86 KB / **1,197 words** |
| Title | 89 chars `Tripura Times - The Voice of Tripura & The Northeast \| Breaking News, Politics & Analysis` | Title has a **leading newline/tab**; all-lowercase slug-style: `\n\ttripura plans major expansion of public healthcare … - Tripura Times` |
| Description | **198 chars** (truncated in SERP) | 198 chars (truncated with "…") |
| Meta keywords | Brand + "Tripura News, Agartala News, Northeast News, India News, International News, Tripura Politics, ePaper Tripura" | **Auto-generated from slug words** ("tripura, plans, major, expansion, of, public, healthcare,…") — junk |
| Robots | `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1` + separate `googlebot` rule | same |
| Canonical | **missing on home** | self-referencing |
| OG/Twitter | **missing on home** | full OG (`article`) + Twitter card, `twitter:site @tripuratimes`, image 1200px+ |
| JSON-LD | **none on home** | **`NewsArticle`** (`@id …#newsarticle`, `mainEntityOfPage`, `headline`, `description`, `image`, `datePublished` +05:30, `dateModified`, `author: Organization "TRIPURATIMES Desk"`, `publisher: NewsMediaOrganization "Tripura Times"` + logo, `articleSection: "Tripura News"`, `inLanguage: en-US`) + `NewsMediaOrganization` (`@id #organization`, logo 300×100) |
| Headings | H1 "TRIPURA TIMES" (site name, not topic) | **two H1s**: "TRIPURA TIMES" + headline; H2: none |
| Breadcrumb | visible marker, **no BreadcrumbList schema** | — |
| Images | 76, all with alt (excellent) | 7, all alt |
| Links | 178 internal / 3 external | — |
| RSS / news sitemap | `/rss.xml`, `/feed.xml`, **`/news-sitemap.xml` with 150 items** (news:publication name, language `en`, publication_date, title, image:title) | — |
| sitemap.xml | **516 URLs**: 500 `/ttimes/<slug>-<id>.html` + 16 category pages (`/News/Tripura-News-4.html`, Northeast-3, National-1, International-2, Sports-5, Business-8, Entertainment-7, …) + static pages; changefreq weekly/daily; priority 0.8/0.9; lastmod 2026-11-28 → **2026-12-19** |
| robots.txt | 1.8 KB, hand-written with comments. Allows `Googlebot`, `Googlebot-News`, `Googlebot-Image`, `bingbot`. Disallows `/backOffice/`, `*.config`, etc. **Blocks AI/scraper bots: `GPTBot`, `ClaudeBot`, `CCBot`, `Bytespider`, `Amazonbot`, `PetalBot` + SEO bots `AhrefsBot`, `SemrushBot`, `MJ12bot`, `DotBot`, `BLEXBot`, `DataForSeoBot` + `Scrapy`, `HTTrack`, `Nikto`, `sqlmap`** | — |
| TTFB | 1.97 s | — |

**Verdict:** Best news technical SEO of the set (RSS + news sitemap + NewsArticle + alt coverage). Its three exploitable weaknesses: **(1) blocks AI crawlers → invisible to ChatGPT/Claude/Perplexity/Gemini-adjacent answer engines**, (2) 198-char descriptions & auto-generated keyword meta, (3) no FAQ/Q&A, no BreadcrumbList schema, no canonical/OG on home. Outperform with clean titles, ~150-char descriptions, Q&A sections, and an AI-open policy.

### 2.8 `tripurachronicle.in` — Tripura Chronicle (WordPress, huge volume)
| Signal | Homepage | Article sample |
|---|---|---|
| Bytes / words | **1,119,825 bytes (1.1 MB!) / 2,792 words** | 465 KB / 1,199 words |
| Title | **`Homepage - Tripura Chronicle`** (28 chars) ← default WP pattern | `3rd ODI: Margin for error very small, India bowlers are learning, says Morne Morkel - Tripura Chronicle` |
| Meta description | **none** | present, ~155 chars |
| Robots | `index, follow, max-snippet:-1, max-video-preview:-1, max-image-preview:large` | same |
| Canonical | `https://tripurachronicle.in/` | self-referencing |
| OG/Twitter | partial (no `og:description`/`og:image` on home) | present |
| JSON-LD | `NewsMediaOrganization` + `Organization` (name **"insight India"**, URL `tripurachronicle.in`, logo hosted on `insightindia.in` ← **brand mismatch**) + `WebSite` + `SearchAction` + `WebPage` + `Person` + `Article` | `NewsMediaOrganization`, `Organization`, `WebSite`, `WebPage`, `Person`, **`BlogPosting`** (not NewsArticle) |
| Headings | **5 `<h1>` tags, all empty**; 116 `<h3>`; 0 `<h2>` | 1 H1 (headline) |
| Images | 123 imgs, 5 no alt | 14 imgs, 1 no alt |
| Links | 415 internal / 14 external | — |
| robots.txt | `Allow: /`; lists `sitemap.xml` + **`sitemap-1.xml` … `sitemap-21.xml`** | — |
| sitemap.xml | **Index with 160 child sitemaps** (`post-sitemap1…N.xml`, 200 URLs each → ~30k+ posts), `lastmod` up to **2026-12-19T10:25Z**, plus taxonomy/page sitemaps in the series | — |
| Feeds | `/feed` (RSS) | — |
| TTFB | 0.62 s (1.02 s total for 1.1 MB) | — |

**Verdict:** Volume monster; weak on titles/descriptions, empty H1s, bloated HTML, brand inconsistency ("insight India" vs "Tripura Chronicle"), `BlogPosting` instead of `NewsArticle`. Beat it on topic/brand queries and freshness, not on volume.

### 2.9 `tripurainfo.com` — Tripurainfo (legacy ASP.NET info + news portal)
| Signal | Observed |
|---|---|
| Reachability | **Timed out from our network (×4 attempts, >60 s)** — server slow and/or geo-restricted. Search engines still have it indexed. |
| SERP title | `TRIPURAINFO : The first news, views & information website of ...` |
| URL pattern | `EnglishNews.aspx?intnid=7326&title=Tripura-Signs-...` (query-string IDs + title param), `WhatsNew.aspx`, `EnglishNewsArchive.aspx`, `pdfjs/web/viewer.html?file=/Login/sPortal/3210.pdf` |
| robots.txt | "generated by www.seoptimer.com"; blocks ~30 admin/comment `.aspx` pages (some rules are full URLs — inelegant); `Sitemap: https://tripurainfo.com/sitemap.xml` |
| sitemap.xml | Single file, **343 URLs**: `Citizen-Services` 83, `JobPortal` 40, `pdfjs` 35, `Advt` 15, `Matrimonials` 10, `Property-Info-Service` 10, `Coaching-Tuition` 9, static govt pages (About Tripura, Governor, CM, Ministers, MLA list), `tenders.aspx`; **216 of 343 URLs contain query strings**; priority values `0.6400`, `0.8000`, `0.5120`, `1.0000`; lastmod 2017-02-21 → 2026-11-28 |
| `ads.txt` | 200 |
| Schema/OG/desc | Not inspectable at home (timeout); article pages are legacy `.aspx` with query strings, unlikely to carry schema. |

**Verdict:** The "content breadth" site (citizen services, schemes, govt directory, tenders, job portal). Its authority is real but the tech is ancient and it is **effectively offline/slow**. The info/utility keyword space (PIN codes, schemes, holidays, pay matrix, e-seva) is underserved → free traffic for TripuraIndex.

### 2.10 `tripurainfoway.com` — Tripura Infoway / TIWN (legacy PHP/Apache)
| Signal | Observed |
|---|---|
| Homepage | 65.6 KB, 743 words, Apache, `no-store`, **no `lang` attribute** |
| Title | `TRIPURAINFOWAY : Tripura's Latest News, Views & IT Portal` (57) |
| Meta description / keywords / canonical / OG / Twitter / JSON-LD | **none / none / none / none / none / none** |
| Robots | `index,follow`, `googlebot: noarchive` |
| robots.txt | blocks `/backoffice-cp/`, `/lib/`, `/captcha/`, `/cache/`, `/configs/`, `/includes/` — **no Sitemap directive**; `sitemap.xml` → **404** (also `sitemap_index.xml`, `sitemap-index.xml` 404) |
| Headings | 0 H1, 0 H2 |
| Images | 48 imgs, 8 no alt |
| Links | 142 internal / 6 external (incl. `plus.google.com` — dead link, `in.weather.com`, govt sites) |
| URL patterns | `/cms/<section>/` (e.g. `/cms/about-tripura/`, `/cms/chief-minister/`, `/cms/budget-2013-14/` — stale), `/archive.html`, TIWN news posts |
| TTFB | **2.46 s** (2.93 s total) |
| Feeds/sitemaps | none found (no `/feed`, no `/rss.xml`) |

**Verdict:** Everything is broken except brand history. A clean, fast, schema-rich site outranks it on every query it holds.

### 2.11 `jagarantripura.com` — Jagaran Tripura (Bengali WordPress news)
| Signal | Homepage | Article sample |
|---|---|---|
| Bytes / words | 84.6 KB / 1,355 words | 58 KB / 849 words |
| Title | `JagaranTripura.Com – Tripura News \| Bengali News \| Breaking News \| India News` (77) | Bengali headline `– JagaranTripura.Com` |
| Meta description | **none** | **none** |
| Robots | `max-image-preview:large` | same |
| Canonical | `https://jagarantripura.com/` | self-referencing |
| OG/Twitter | **none on home** | partial (`og:title/description/image/type/url`, `twitter:card/image`) |
| JSON-LD | **none** | **none** |
| Headings | 0 H1; H2s: মুখ্য খবর, ত্রিপুরা, প্রধান খবর, দেশ, উত্তর-পূর্বাঞ্চল, বিদেশ, খেলা, বিনোদন, বাণিজ্য, স্বাস্থ্য, প্রযুক্তি, ভ্রমণ, সম্পাদকীয়, দিনের খবর | 1 H1 (Bengali headline) |
| Images | 121 imgs, **59 no alt** | 69 imgs, 7 no alt |
| Stack | WordPress on Hostinger (`srv1411106.hstgr.cloud`), Cloudflare, `cf-cache-status: REVALIDATED`, `Cache-Control: no-store` | — |
| robots.txt | `Disallow: /wp-admin/`, `Allow: /wp-admin/admin-ajax.php`, `Sitemap: /wp-sitemap.xml`, disallows `/wpo/wpo-plugins-tables-list.json` | — |
| Sitemap | `wp-sitemap.xml` index → **17 children: category-1, post_tag-1…14, post_format-1, users-1 … NO posts sitemap!** `wp-sitemap-posts-post-1.xml` → **404** | — |
| `llms.txt` | **200 but broken**: "WordPress site / Hello world! / Sample Page" and links to `http://srv1411106.hstgr.cloud/?p=1` (Hostinger plugin auto-generation never regenerated) | — |
| Feeds | `/feed` (RSS, 200) | — |
| URL pattern | `/YYYY/MM/DD/slug/`; some Bengali slugs percent-encoded (`/2026/12/08/%e0%a6%ae%e0%a6%be%e0%a6%b2%e0%a7%8d%e0%a6%a6%e0%a7%80…`) | — |
| TTFB | 1.24 s | — |

**Verdict:** The only serious Bengali competitor, and it is technically broken (no schema, no description, posts missing from sitemap, broken llms.txt, half the images without alt). A **bilingual EN+BN TripuraIndex with correct `hreflang`** is a clear wedge.

---

## 3. Cross-Site Pattern Analysis — What the Winners Actually Do

### 3.1 Technical SEO patterns
1. **Server-rendered HTML wins.** The only SPA that ranks well for content terms (`tripuracareer.in`) is *not* an SPA. The three SPAs (TPSC, JRBT, TJP body) have 2–15 words of crawlable text. TJP works around it by *injecting the head* (title/desc/canonical/OG/JSON-LD) per route in the raw HTML — but the body is still empty.
2. **`max-image-preview:large, max-snippet:-1, max-video-preview:-1`** is on every modern site (TripuraCareer, Tripura Times, Tripura Chronicle, TJP) → enables Google Discover large-image cards and full snippets.
3. **Canonical host consistency** matters: TripuraCareer canonicalises to `www.`, TJP/Times/Chronicle/Jagaran to non-`www.`; JRBT has an apex/`www` split (apex 404 on HTTPS).
4. **`robots.txt` + XML sitemap are table stakes** — every site except the 3 official portals has them; the leaders (Times, Chronicle, TripuraCareer) keep `lastmod` fresh (to the same day).
5. **Clean, keyword-in-URL slugs**: `/jobs/<slug>`, `/ttimes/<slug>-<id>.html`, `/category/<slug>/<slug>/`, `/YYYY/MM/<slug>.html`. Avoid query strings (Tripurainfo's 216/343 URLs have `?`).
6. **RSS feeds** exist on Times, TripuraCareer, Chronicle, Jagaran → syndication + faster discovery.
7. **`news-sitemap.xml`** only Times (150 fresh items) — TJP declared one but it is empty.
8. **Image SEO**: Times and TripuraCareer have alt on ~100% of images; Chronicle/Jagaran/Infoway do not. **WebP + responsive `srcset` + `fetchpriority="high"` hero preload** only on TJP.
9. **Speed**: best TTFB is ~0.6 s (TPSC/Industries/Chronicle), worst 2.1–2.5 s (TripuraCareer/Times/Infoway). Nobody is fast-and-clean at the same time → easy CWV win.

### 3.2 On-page patterns
- **Title formula** used by the winners: `{Exact Post/Exam Name} {Year} – {N Posts|Vacancy|Result|Admit Card} {modifier} | {Brand}` (≤60–65 chars). TripuraCareer: `CCRH Agartala Recruitment 2026 – 03 JRF Walk-in Posts`.
- **Description**: 130–155 chars, present tense, primary keyword first, includes year + post count + action verb ("Apply online from…", "Download…", "Check…").
- **H1 = exact title** (article level). Homepage H1 is often missing/broken (TripuraCareer has no H1; Chronicle has 5 empty H1s; Times uses the site name as H1) → easy win.
- **H2s are literal search queries**: "Overview", "Vacancy Details", "Educational Qualification", "Age Limit & Salary", "How to Apply", "Important Links", "Frequently Asked Questions (FAQs)". Each H2 is a mini landing page for a "People Also Ask" query.
- **Tables** carry the facts Google/LLMs extract (vacancy break-up, dates, salary, eligibility) — all three job players use them; news sites don't.
- **Word count**: 700–1,500 words for job posts; 850–1,250 for news; 1,700–2,800 for hubs/homepages.
- **FAQ sections with 4–6 Q&As** are used by TripuraCareer only.
- **Keyword meta tag**: still used by TripuraCareer (40+ terms) and Times (auto-generated) — irrelevant to Google ranking but a free list of terms they target. Use them as a keyword map (§6), don't waste bytes adding the tag.

### 3.3 Structured data (schema) patterns
| Site | Homepage JSON-LD | Article/Job JSON-LD |
|---|---|---|
| tripurajobportal.com | `Organization`, `WebSite`+`SearchAction` | `BreadcrumbList` + `JobPosting` + `Organization` + `Place` + `PostalAddress` |
| tripuracareer.in | `WebSite` | `BlogPosting` (Person author + Org publisher + logo) + `FAQPage` (4 Q&A, visible-mirrored) |
| tripuratimes.com | none | `NewsArticle` (Org author "TRIPURATIMES Desk", NewsMediaOrganization publisher, articleSection, inLanguage) + `NewsMediaOrganization` |
| tripurachronicle.in | `NewsMediaOrganization`+`Organization`+`WebSite`+`SearchAction`+`WebPage`+`Person`+`Article` | `BlogPosting` + `Person` + `Organization` |
| jagarantripura.com / tripurainfoway.com / tripurainfo.com / tpsc / jrbtripura / industries portal | **none** | **none** |

**Takeaway:** Nobody uses the *full* stack (`Organization` + `WebSite` + `SearchAction` + `BreadcrumbList` + `JobPosting`/`NewsArticle` + `FAQPage` + `Person` author + `ImageObject` + `sameAs`). Combine them all and you are technically ahead of every site in the list.

### 3.4 AEO patterns (Answer Engine Optimization — featured snippets, PAA, voice, AI Overviews)
- Only **TripuraCareer** does Q&A properly: visible FAQ + matching `FAQPage` JSON-LD (Google requires the marked-up text to be visible on the page).
- Its article headings are *questions* and its tables give atomic facts — exactly what featured snippets and AI Overviews lift.
- Nobody does: "Quick Answer" boxes (40–60 words directly under H1), definition blocks ("What is JRBT?"), comparison tables, step lists with `HowTo`-style structure, or `speakable` markup.
- Nobody has a **FAQ hub** or question-targeted URLs (e.g. `/faq/how-to-download-tpsc-admit-card/`).

### 3.5 GEO patterns (Generative Engine Optimization — visibility in ChatGPT, Claude, Perplexity, Gemini, Copilot, AI Overviews)
| Site | AI crawler policy | `llms.txt` | Content chunkability |
|---|---|---|---|
| tripuratimes.com | **Blocks** GPTBot, ClaudeBot, CCBot, Bytespider, Amazonbot, PetalBot | none | tables/lists, good |
| tripurachronicle.in | allows (no AI-specific rules) | none | heavy pages, H1s broken |
| tripuracareer.in | allows | none | excellent (tables, FAQ, 700+ words) |
| tripurajobportal.com | allows | none | SPA body → LLM fetchers see 10 words |
| jagarantripura.com | allows | **broken** (`Hello world!`, `srv1411106.hstgr.cloud`) | no schema, weak structure |
| tripurainfoway / tripurainfo | allows | none | no schema, no desc |
| official portals | n/a | none | JS-only → LLMs see nothing |

**Takeaway:** GEO is completely un-contested in this niche. A site that (a) allows AI search/citation bots explicitly in `robots.txt`, (b) ships a *correct* `llms.txt`, (c) writes self-contained answer blocks and Q&A, and (d) is server-rendered HTML will be the default citation for "Tripura govt jobs / TPSC / JRBT / Tripura news" questions in AI assistants.

---

## 4. Weaknesses to Exploit (Competitor Attack Surface)

| Competitor | Exploitable weakness | TripuraIndex move |
|---|---|---|
| tpsc.onlinetripura.in | Empty JS shell; no meta/schema/sitemap | Publish "TPSC <exam> <stage> 2026" pages within hours; include official PDF link + summary tables |
| jrbtripura.com | Wrong `<title>`; apex 404; only PDFs rank; no sitemap | Own "JRBT …" interpreted queries: shortlist, interview schedule, admit card, result, document verification |
| recruitment.industriestripura.in | No description/schema, "Header" H1, typo, one page | One deep article per notification ("Tripura Industries & Commerce Recruitment 2026 – 48 Posts: Eligibility, Apply Online") |
| tripurajobportal.com | SPA body, 6 jobs, empty news/articles sitemaps, mojibake alternateName | HTML-first + real volume; keep `JobPosting` schema and per-route head injection; never ship empty sitemaps |
| tripuracareer.in | Slow (2.1 s TTFB); no JobPosting/BreadcrumbList/dateModified; missing alt; keyword meta; Blogger limits | Match template + add those 4 missing things; faster static hosting; visible "Last updated" |
| tripuratimes.com | Blocks AI bots; 198-char desc; slug-lowercase titles; keyword meta junk; home has no canonical/OG/schema; 2 H1s | AI-open robots.txt; 150-char descriptions; sentence-case titles with year; Q&A + BreadcrumbList |
| tripurachronicle.in | "Homepage - Tripura Chronicle" title; no description; 5 empty H1s; 1.1 MB page; brand = "insight India" | Clean title/desc; ≤150 KB HTML; consistent brand entity; NewsArticle (not BlogPosting) |
| tripurainfo.com | Unreachable/slow; query-string URLs; 2017-era lastmod; bloated sitemap priorities | Fast, clean URLs; build the "info hub" (schemes, services, holidays, pay matrix) it used to own |
| tripurainfoway.com | No desc/schema/OG/canonical/sitemap/lang; 0 H1; 2.45 s TTFB; dead Google+ link | Any well-built article outranks it |
| jagarantripura.com | No schema/desc; posts sitemap 404; 49% images no alt; broken llms.txt | Bilingual EN/BN with `hreflang`, proper schema, valid llms.txt |
| jobstripura.com | Parked | Ignore |

---

## 5. Competitive SERP Reality Check (19 Dec 2026)

- **"Tripura govt jobs 2026 recruitment"** → freejobalert, 9curry, rojgarpulse, assamjobtoday, sarkari-naukri, nejobs, plus Instagram. **No** Tripura-specific portal in the top results. → Head term is aggregator-owned; long-tail is open.
- **"Tripura news today Agartala"** → agartalanewslive, republictripura, habely, enewstime, eastmojo, **tripuratimes**, news18/PTI, TOI, The Hindu. → News discovery is driven by freshness + Google News/Discover signals, not by one site.
- **"JRBT Tripura recruitment 2026 notification"** → jrbtripura.com **PDFs**, tripurainfo, tripurajobpulse, northeastjob, jobshouter, fresherslive. → The *official* PDF ranks, but the explanatory pages are third-party blogs — **this is where TripuraIndex wins**.
- **"TPSC recruitment 2026 admit card result"** → pscnotes, easyshiksha, examdial, toppersexam, news-views, fresherslive, YouTube, skbacademy. → Again no dominant Tripura brand; aggregator blogs win on structured long-form pages.

**Implication:** There is no entrenched "TripuraIndex of Tripura". Every winning page in the SERPs is either (a) a national aggregator with a generic template, or (b) a local site with broken on-page/technical SEO. A focused, fast, schema-complete, bilingual site can take the local-intent and long-tail layers quickly, then push into head terms.

---

## 6. Keyword Universe (everything the competitors target + what they miss)

### 6.1 Head / money keywords (job portal)
`tripura jobs` · `tripura job` · `jobs in tripura` · `job in tripura` · `tripura govt jobs` · `tripura government jobs` · `tripura govt jobs 2026` · `tripura govt jobs 2027` · `tripura sarkari naukri` · `tripura sarkari chakri` · `tripura sarkari result` · `tripura recruitment` · `tripura recruitment 2026` · `tripura recruitment 2026-27` · `latest tripura recruitment` · `tripura vacancy` · `tripura vacancy 2026` · `tripura job vacancy` · `tripura job vacancy 2026` · `tripura job alert` · `free job alert tripura` · `tripura job alerts` · `tripura career` · `tripuracareer` · `tripura career 2026-27` · `tripura job portal` · `tripura jobs portal` · `tripura index` · `tripuraindex` · `tripuraindex.in` · `tripura rojgar` · `tripura naukri` · `tripura employment news` · `northeast india govt jobs` · `north east govt jobs` · `northeast jobs` · `jobs in northeast india`
**Agartala:** `jobs in agartala` · `agartala jobs` · `job in agartala` · `agartala vacancy` · `agartala job vacancy` · `agartala recruitment 2026` · `private jobs in agartala` · `agartala sarkari naukri` · `part time jobs in agartala` · `work from home jobs agartala`

### 6.2 Recruiters / departments (entity keywords — build a landing page for each)
**State:** `TPSC recruitment 2026` · `TPSC notification` · `TPSC admit card` · `TPSC result` · `TPSC answer key` · `TPSC syllabus` · `TPSC exam pattern` · `TPSC previous year question paper` · `Tripura Public Service Commission` · `JRBT Tripura recruitment` · `JRBT group C` · `JRBT group D` · `JRBT LDC` · `JRBT junior operator pump` · `JRBT JMTO` · `JRBT interview` · `JRBT shortlist` · `JRBT result` · `JRBT admit card` · `Joint Recruitment Board Tripura` · `Tripura Police recruitment` · `Tripura Police constable` · `Tripura Police SI` · `TSR recruitment` · `Tripura State Rifles` · `Tripura TET 2026` · `TRBT Tripura TET` · `Tripura TET notification` · `Tripura TET admit card` · `Tripura TET result` · `Tripura TET merit list` · `DME Tripura recruitment` · `DHS Tripura recruitment` · `NHM Tripura recruitment` · `AGMC recruitment` · `Tripura Dental College recruitment` · `Tripura University recruitment` · `NIELIT Agartala recruitment` · `Tripura Industries & Commerce recruitment` · `TIDC recruitment` · `TRESP Tripura` · `TRLM Tripura` · `TTAADC recruitment` · `TSECL recruitment` · `TFDPC recruitment` · `Tripura Gramin Bank recruitment` · `Tripura High Court recruitment` · `TBSE recruitment` · `TTEB recruitment` · `Tripura Home Guard recruitment` · `Tripura Forest Department recruitment` · `Tripura PWD recruitment` · `Tripura Health Department recruitment` · `Tripura Education Department recruitment` · `Tripura Agriculture Department recruitment` · `Tripura Social Welfare recruitment` · `Tripura Tribal Welfare recruitment` · `Tripura Tourism recruitment` · `Tripura Police Housing Corporation`
**Central / PSU:** `SSC CGL Tripura` · `SSC GD Tripura` · `Railway recruitment Tripura` · `RRB Tripura` · `ONGC Tripura recruitment` · `NEEPCO recruitment` · `OTPC recruitment` · `Assam Rifles recruitment` · `CRPF recruitment Tripura` · `BSF recruitment Tripura` · `Indian Army recruitment Tripura` · `IB recruitment` · `CISF recruitment` · `Postal Circle Tripura recruitment` · `SBI Tripura recruitment` · `IBPS Tripura`

### 6.3 Long-tail by qualification
`10th pass jobs in tripura` · `12th pass jobs in tripura` · `ITI jobs in tripura` · `diploma jobs in tripura` · `graduate jobs in tripura` · `postgraduate jobs in tripura` · `engineering jobs in tripura` · `degree jobs in tripura` · `B.Ed jobs tripura` · `B.Sc jobs tripura` · `B.Com jobs tripura` · `BA jobs tripura` · `B.Tech jobs tripura` · `MBA jobs tripura` · `LLB jobs tripura` · `D.El.Ed jobs tripura` · `nursing jobs tripura` · `staff nurse vacancy tripura` · `teacher recruitment tripura` · `tet qualified teacher recruitment tripura` · `contractual jobs tripura` · `data entry jobs agartala` · `computer operator jobs tripura` · `driver jobs tripura` · `security guard job agartala` · `accountant job agartala` · `receptionist jobs agartala` · `delivery boy job agartala` · `sales executive job agartala`

### 6.4 Long-tail by district (8 district hubs + towns)
`jobs in west tripura` · `jobs in sepahijala` · `jobs in khowai` · `jobs in gomati` · `jobs in south tripura` · `jobs in dhalai` · `jobs in unakoti` · `jobs in north tripura` · `jobs in agartala` · `jobs in bishalgarh` · `jobs in udaipur tripura` · `jobs in belonia` · `jobs in ambassa` · `jobs in kailashahar` · `jobs in dharmanagar` · `jobs in teliamura` · `jobs in sonamura` · `jobs in sabroom` · `jobs in kamalpur` · `jobs in jirania` · `jobs in mohanpur` · `jobs in kumarghat` · `jobs in kanchanpur` · `jobs in panisagar` · `jobs in kadamtala` · `jobs in ranirbazar` · `jobs in bamutia`

### 6.5 Exam-outcome keywords (high-intent, seasonal spikes)
`tripura admit card` · `tripura exam admit card 2026` · `tripura hall ticket download` · `tripura result` · `tripura exam result 2026` · `tripura answer key` · `tripura final answer key` · `tripura merit list` · `tripura cut off marks` · `tripura exam date` · `tripura exam postponed` · `tripura syllabus` · `tripura exam pattern` · `tripura previous year question paper` · `tripura interview schedule` · `tripura document verification` · `tripura counselling` · `tripura seat allotment` · `tripura scorecard` · `tripura objection window` · `tripura provisional answer key` · `tripura waiting list` · `tripura joining letter`

### 6.6 News / current-affairs keywords
`tripura news` · `tripura news today` · `tripura latest news` · `tripura news live` · `agartala news` · `agartala news today` · `tripura breaking news` · `tripura politics news` · `tripura government news` · `cm manik saha` · `manik saha news` · `tripura bjp` · `tripura congress` · `tipra motha` · `tripura assembly` · `tripura budget 2026` · `tripura cabinet decision` · `tripura high court news` · `tripura crime news` · `tripura accident` · `tripura weather today` · `tripura rain alert` · `tripura bandh` · `tripura strike` · `tripura election` · `tripura panchayat election 2026` · `tripura job news` · `tripura education news` · `tbse result 2026` · `tripura board result` · `tripura madhyamik result 2026` · `tripura higher secondary result 2026` · `tripura madrasa board result` · `tripura university result` · `tripura tourism news` · `destination tripura conclave` · `tripura it news` · `tripura startup` · `tripura scheme news` · `tripura new scheme 2026` · `tripura road accident` · `tripura rainfall` · `tripura flood` · `tripura landslide`

### 6.7 Info / utility keywords (the Tripurainfo niche, now under-served)
`tripura citizen services` · `tripura e-district` · `tripura e-seva` · `tripura land records` · `tripura mutation` · `tripura porcha` · `tripura income certificate` · `tripura caste certificate` · `tripura domicile certificate` · `tripura birth certificate` · `tripura death certificate` · `tripura ration card` · `tripura old age pension` · `tripura widow pension` · `tripura disability pension` · `tripura pm awas yojana` · `tripura pm kisan` · `tripura lakshmir bhandar` · `tripura krishak bandhu` · `tripura yuvashree` · `tripura kanyashree` · `tripura scholarship` · `tripura pre matric scholarship` · `tripura post matric scholarship` · `tripura cm scholarship` · `tripura government holidays 2026` · `tripura holiday list 2026` · `tripura pin code list` · `tripura districts` · `tripura subdivisions` · `tripura blocks` · `tripura villages list` · `tripura ministers list` · `tripura mla list` · `tripura chief minister` · `tripura governor` · `tripura cabinet ministers` · `tripura pay matrix` · `tripura da 2026` · `tripura dearness allowance` · `tripura pay commission` · `tripura 7th pay commission` · `tripura employee salary` · `tripura pension rules` · `tripura tender` · `tripura tender 2026` · `tripura e-tender` · `tripura transport` · `tripura bus timetable` · `tripura train` · `tripura flight` · `tripura tourism places` · `unakoti` · `neermahal` · `chabimura` · `dumboor lake` · `jampui hills` · `pilak` · `debtamura` · `tripura sundari temple` · `kharchi puja 2026` · `garia puja` · `ker puja` · `orange festival tripura` · `tripura tourism festival`

### 6.8 Bengali keywords (bilingual gap — only Jagaran competes, and it is broken)
`ত্রিপুরা সরকারি চাকরি` · `ত্রিপুরা চাকরি` · `ত্রিপুরা চাকরির খবর` · `ত্রিপুরা নিয়োগ ২০২৬` · `ত্রিপুরা ভ্যাকান্সি` · `আগরতলা চাকরি` · `ত্রিপুরা পুলিশ নিয়োগ` · `ত্রিপুরা টেট ২০২৬` · `জেআরবিটি নিয়োগ` · `টিপিএসসি নিয়োগ` · `টিপিএসসি অ্যাডমিট কার্ড` · `ত্রিপুরা রেজাল্ট` · `ত্রিপুরা মেধা তালিকা` · `ত্রিপুরা খবর` · `ত্রিপুরা সংবাদ` · `আগরতলা খবর` · `ত্রিপুরা আজকের খবর` · `ত্রিপুরা ব্রেকিং নিউজ` · `ত্রিপুরা সরকারি প্রকল্প` · `ত্রিপুরা প্রকল্প তালিকা` · `ত্রিপুরা ভর্তি` · `ত্রিপুরা ছুটি তালিকা ২০২৬` · `ত্রিপুরা ই-সেবা` · `ত্রিপুরা জমির তথ্য` · `ত্রিপুরা পেনশন প্রকল্প` · `ত্রিপুরা সরকারি কর্মচারী বেতন` · `ত্রিপুরা মন্ত্রী তালিকা`

### 6.9 AEO / "People Also Ask" question bank (use as FAQ + H2 headings)
**Job notifications**
- How to apply for {exam} 2026?
- What is the last date to apply for {exam} 2026?
- How many vacancies are there in {exam} 2026?
- What is the salary of {post} in Tripura?
- What is the age limit for {post} in Tripura?
- What is the qualification required for {post}?
- What is the selection process for {post}?
- Is {post} a government job?
- Can 12th pass / graduates / ITI holders apply for {post}?
- What is the application fee for {exam}?
- What is the official website for {exam}?
- Is {exam} recruitment 2026 out?
**Admit card / result**
- When will {exam} admit card be released?
- How to download {exam} admit card 2026?
- When is {exam} result date?
- How to check {exam} result 2026?
- How to download {exam} scorecard / merit list?
- What is the cut-off marks for {exam}?
- How to raise objection on {exam} answer key?
- When is {exam} interview / document verification?
**Exams / boards**
- What is the exam pattern for {exam}?
- What is the syllabus for {exam}?
- How many questions are asked in {exam}?
- What is the exam date of Tripura TET 2026?
- Is Tripura TET compulsory for teacher jobs in Tripura?
- What is the official website of TPSC?
- What is JRBT in Tripura?
- What is the difference between TPSC and JRBT?
- How to check TBSE Madhyamik result 2026?
- How to check Tripura Higher Secondary result 2026?
- How to get a job in Tripura government?
- Which are the upcoming govt jobs in Tripura?
**Civic / utility**
- How to apply for Tripura ration card online?
- How to download Tripura land records (porcha)?
- How to get income certificate in Tripura?
- What is the helpline number of TPSC / JRBT?
- How to check Tripura government holiday list 2026?
- What is the DA rate in Tripura in 2026?

### 6.10 Brand / navigational keywords to defend
`tripuraindex` · `tripuraindex.in` · `tripura index` · `tripuraindex jobs` · `tripuraindex news` · `tripura job portal` · `tripura career` · `tripuracareer` · `tripura info` · `tripurainfo` · `tripura times` · `tripura chronicle` · `tripuratimes.com` · `tripurachronicle.in` · `jagarantripura` · `onlinetripura` · `jrbtripura.com` · `tripurainfoway`

---

## 7. TripuraIndex.in — Site Architecture Blueprint

**Principle:** HTML-first (server-rendered or static). Zero JS-dependent content. One URL per search intent. Every page ≤150 KB HTML.

### 7.1 URL structure (clean, lowercase, hyphenated, keyword-first, no IDs/query strings)
```
/                                         Home (latest jobs + admit cards + results + news)
/jobs/                                    All jobs hub
/jobs/tripura-government/                 State govt jobs
/jobs/central-government/                 Central govt / PSU jobs
/jobs/private/                            Private jobs in Tripura
/jobs/{slug}/                             Individual job notification   e.g. /jobs/tripura-tet-2026-notification/
/jobs/district/{district}/                8 district hubs  (west-tripura, sepahijala, khowai, gomati, south-tripura, dhalai, unakoti, north-tripura)
/jobs/qualification/{level}/              10th, 12th, iti, diploma, graduate, postgraduate, engineering, degree
/jobs/department/{dept}/                  tpsc, jrbt, tripura-police, dme, nhm, agmc, tripura-university, nielit, tidc, tresp, ttaadc, tsecl, tripura-high-court ...
/exams/tripura-tet/                       Exam hub (pattern/syllabus/notification/result)
/admit-card/  /admit-card/{slug}/
/results/     /results/{slug}/
/answer-key/  /answer-key/{slug}/
/syllabus/    /syllabus/{slug}/
/news/        /news/{category}/{slug}/   Categories: tripura, agartala, politics, education, business, sports
/schemes/     /schemes/{slug}/           Govt schemes & citizen services
/info/        /info/{slug}/              Holidays, pay matrix, pin codes, ministers, districts, tourism
/faq/{slug}/                             Standalone question pages (AEO)
/bn/  /bn/jobs/{slug}/  /bn/news/{slug}/ Bengali mirror with hreflang (en-IN ↔ bn-IN, x-default en-IN)
```
**Rules:** self-referencing canonical on every page; `www.` or apex — pick one and 301 the other; lowercase slugs; no dates in job URLs (jobs get updated, not replaced); dates are fine in news URLs.

### 7.2 Internal linking (hub-and-spoke + "related" graph)
- Breadcrumbs on every page (`Home › Jobs › TPSC › {post}`) + `BreadcrumbList` JSON-LD.
- Job post → links to: department hub, qualification hub, district hub, related jobs (3–6), exam hub, previous/next stage pages (Notification ⇄ Admit Card ⇄ Result).
- Hubs → list latest 10–20 items with title + date + post count; paginate with `rel=next/prev` or plain links (not JS "load more" only).
- Footer: top hubs + About/Contact/Editorial Policy/Privacy/Sitemap (HTML sitemap).
- Every page reachable in ≤3 clicks from home.

---

## 8. On-Page Templates & Formulas

### 8.1 Title tags (≤60–65 chars; keyword first; year; number; brand last)
| Page type | Formula | Example |
|---|---|---|
| Job post | `{Exam} {Year} – {N} {Post} {Stage} \| TripuraIndex` | `Tripura TET 2026 – Notification Out, Apply Online for 2,000+ Posts` |
| Admit card | `{Exam} Admit Card {Year} – Direct Download Link` | `TPSC Senior Computer Assistant Admit Card 2026 – Download` |
| Result | `{Exam} Result {Year} – Check Merit List & Cut Off` | `JRBT Group C Result 2026 – Check Merit List, Cut Off` |
| Answer key | `{Exam} Answer Key {Year} – Download PDF, Objection` | `TPSC PA Answer Key 2026 – Download & Raise Objection` |
| Hub | `{Category} {Year} – Latest {N} Notifications` | `Tripura Govt Jobs 2026 – Latest 150+ Notifications` |
| News | `{Headline} – {Month Year}` | `Tripura Signs MoU with IIT Kharagpur for Agartala Centre` |
| FAQ | `{Question}? – Answer {Year}` | `How to Download TPSC Admit Card 2026? – Step-by-Step` |
| Department hub | `{Dept} Recruitment {Year} – Latest Notifications` | `TPSC Recruitment 2026 – Latest Notifications & Results` |

**Never** use the default `Homepage - Brand` pattern (Chronicle's mistake). Home title: `TripuraIndex – Tripura Govt Jobs, Admit Cards, Results & News 2026`.

### 8.2 Meta descriptions (140–155 chars, active voice, include the answer)
- Job: `Tripura TET 2026 notification released for 2,000+ posts. Check eligibility, age limit, salary, application fee, important dates & apply online link.`
- Result: `JRBT Group C Result 2026 declared. Check merit list, cut-off marks, interview schedule and direct PDF download link on TripuraIndex.`
- News: `The Tripura government signed an MoU with IIT Kharagpur to set up an outreach centre in Agartala. Read full details on TripuraIndex.`

### 8.3 Job notification article template (beat TripuraCareer by adding what it lacks)
```
H1: {Exam} {Year} – {N} Posts {Stage}
[Quick Answer box: 40–60 words — who, how many posts, last date, apply link]   ← AEO
[Last Updated: 19 Dec 2026, 6:30 PM]  + dateModified in schema                ← beats TripuraCareer
H2: {Exam} Notification 2026 – Overview
   Table: Organization | Advt No | Post Name | Total Vacancies | Salary | Job Type | Selection Mode | Last Date
H2: Important Dates
   Table: Notification Date | Apply Start | Last Date | Fee Payment | Exam Date | Admit Card
H2: Vacancy Details
   Table: Post Name | UR | OBC | SC | ST | EWS | Total
H2: Eligibility / Educational Qualification
   Table or bullet list + experience
H2: Age Limit & Salary
   Table: Minimum/Maximum Age (as on date) | Age relaxation | Pay Scale / Salary
H2: Application Fee
H2: Selection Process
   Numbered list (Written → Interview → Document Verification)
H2: How to Apply Online (Step-by-Step)
   Numbered list 1..8 with direct "Apply Online" CTA button
H2: Important Links
   Table: Official Notification PDF | Apply Online | Official Website
H2: Frequently Asked Questions (FAQs)
   4–6 visible Q&As (exact text mirrored in FAQPage JSON-LD)
[H3: Related Jobs / Related Links]
[Author box: name, role, bio link, LinkedIn/sameAs]
[Sources: official PDF link + date verified]
```
**Length:** 800–1,500 words. **Images:** 1 featured (1200×675, WebP, alt = title), 0 decoration. **Outbound links:** 1–2 to official sources (`rel="noopener"`, do follow to official govt sites — builds trust signals).

### 8.4 News article template
```
H1: Headline (sentence case, ≤70 chars)
[Quick summary box: 2 bullets]
[Last Updated timestamp]
Dateline: Agartala, {date} — lead paragraph answers Who/What/When/Where in ≤50 words (AEO)
Body: short paragraphs (2–3 sentences), H2 subheads every 150–250 words
H2: Why it matters / Key points (bullets)
[Image with caption + alt]
H2: What happens next
[Related news links]
[Author + Editorial policy link]
```

### 8.5 Image SEO
- One descriptive filename (`tripura-tet-2026-notification.webp`), not `IMG_5060.png`.
- Mandatory `alt` on 100% of images (Jagaran misses 49%, Chronicle misses some, TripuraCareer misses 9/11 on home).
- WebP/AVIF, explicit `width`/`height`, `loading="lazy"` below the fold, `fetchpriority="high"` on LCP hero (only TJP does this today).
- OG image 1200×630 per article (auto-generated with title text if possible).

---

## 9. Schema Markup Library (copy-paste JSON-LD)

### 9.1 Site-wide (home + all pages): Organization + WebSite + SearchAction
```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://tripuraindex.in/#organization",
      "name": "TripuraIndex",
      "alternateName": ["TripuraIndex.in", "ট্রিপুরাইনডেক্স"],
      "url": "https://tripuraindex.in/",
      "logo": {
        "@type": "ImageObject",
        "url": "https://tripuraindex.in/assets/logo-512.png",
        "width": 512, "height": 512
      },
      "email": "contact@tripuraindex.in",
      "areaServed": { "@type": "AdministrativeArea", "name": "Tripura, India" },
      "address": { "@type": "PostalAddress", "addressLocality": "Agartala", "addressRegion": "Tripura", "addressCountry": "IN" },
      "sameAs": [
        "https://www.facebook.com/tripuraindex",
        "https://x.com/tripuraindex",
        "https://www.youtube.com/@tripuraindex",
        "https://t.me/tripuraindex",
        "https://www.instagram.com/tripuraindex",
        "https://www.linkedin.com/company/tripuraindex",
        "https://www.wikidata.org/wiki/QXXXXXXXX"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://tripuraindex.in/#website",
      "url": "https://tripuraindex.in/",
      "name": "TripuraIndex",
      "inLanguage": ["en-IN", "bn-IN"],
      "publisher": { "@id": "https://tripuraindex.in/#organization" },
      "potentialAction": {
        "@type": "SearchAction",
        "target": { "@type": "EntryPoint", "urlTemplate": "https://tripuraindex.in/search?q={search_term_string}" },
        "query-input": "required name=search_term_string"
      }
    }
  ]
}
```

### 9.2 BreadcrumbList (every non-home page)
```json
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://tripuraindex.in/" },
    { "@type": "ListItem", "position": 2, "name": "Jobs", "item": "https://tripuraindex.in/jobs/" },
    { "@type": "ListItem", "position": 3, "name": "TPSC", "item": "https://tripuraindex.in/jobs/department/tpsc/" },
    { "@type": "ListItem", "position": 4, "name": "TPSC Senior Computer Assistant Recruitment 2026", "item": "https://tripuraindex.in/jobs/tpsc-senior-computer-assistant-2026/" }
  ]
}
```

### 9.3 JobPosting (job notification pages — unlocks Google Jobs)
```json
{
  "@context": "https://schema.org",
  "@type": "JobPosting",
  "title": "Junior Research Fellow (Homoeopathy)",
  "description": "<p>RRIH Agartala (CCRH) invites applications for 03 Junior Research Fellow posts. <a href=\"https://tripuraindex.in/jobs/ccrh-agartala-jrf-2026/\">Full details</a>.</p>",
  "identifier": { "@type": "PropertyValue", "name": "CCRH", "value": "01/2026-27/RRIH/AGARTALA" },
  "datePosted": "2026-12-18",
  "validThrough": "2026-12-21T09:00:00+05:30",
  "employmentType": ["CONTRACTOR", "FULL_TIME"],
  "hiringOrganization": {
    "@type": "Organization",
    "name": "Regional Research Institute of Homoeopathy (CCRH), Agartala",
    "sameAs": "https://ccrhindia.ayush.gov.in/"
  },
  "jobLocation": {
    "@type": "Place",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Joy Krishna Kobra Para Road, Khumulwng, Jirania",
      "addressLocality": "Agartala",
      "addressRegion": "Tripura",
      "postalCode": "799045",
      "addressCountry": "IN"
    }
  },
  "baseSalary": {
    "@type": "MonetaryAmount",
    "currency": "INR",
    "value": { "@type": "QuantitativeValue", "value": 37000, "unitText": "MONTH" }
  },
  "applicantLocationRequirements": { "@type": "Country", "name": "India" },
  "directApply": false,
  "url": "https://tripuraindex.in/jobs/ccrh-agartala-jrf-2026/"
}
```
> **Google Jobs rules:** only mark up *real* postings (not results/admit-card news), keep `validThrough` accurate, **remove or `noindex` the JobPosting markup after the last date** (expired jobs get manual actions), and never duplicate the same posting at multiple URLs.

### 9.4 FAQPage (mirror visible Q&As exactly)
```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How many vacancies are available in CCRH Agartala JRF Recruitment 2026?",
      "acceptedAnswer": { "@type": "Answer", "text": "There are a total of 03 vacancies (UR-01, OBC-01, SC-01) for Junior Research Fellow (Homoeopathy)." }
    },
    {
      "@type": "Question",
      "name": "When is the Walk-in-Interview for RRIH Agartala JRF 2026?",
      "acceptedAnswer": { "@type": "Answer", "text": "The Walk-in-Interview will be held on 21 December 2026 (Monday) from 09:00 AM at RRIH, Khumulwng, Jirania, Agartala, Tripura (W) - 799045." }
    }
  ]
}
```
> Note: Since Aug 2023 Google shows FAQ rich results mainly for well-known government/health sites, and HowTo rich results were retired — **still add FAQPage**: it is used by other engines, AI answer engines and LLM retrieval, and it structures your content for snippets.

### 9.5 NewsArticle (news pages)
```json
{
  "@context": "https://schema.org",
  "@type": "NewsArticle",
  "@id": "https://tripuraindex.in/news/tripura/tripura-iit-kharagpur-mou/#article",
  "mainEntityOfPage": { "@type": "WebPage", "@id": "https://tripuraindex.in/news/tripura/tripura-iit-kharagpur-mou/" },
  "headline": "Tripura Signs MoU with IIT Kharagpur for Agartala Outreach Centre",
  "description": "The Tripura government signed an MoU with IIT Kharagpur to set up an outreach centre in Agartala.",
  "image": ["https://tripuraindex.in/uploads/2026/12/tripura-iit-kharagpur-mou-1200x675.webp"],
  "datePublished": "2026-12-19T11:30:00+05:30",
  "dateModified": "2026-12-19T12:10:00+05:30",
  "author": { "@type": "Person", "name": "Author Name", "url": "https://tripuraindex.in/author/author-name/" },
  "publisher": { "@id": "https://tripuraindex.in/#organization" },
  "articleSection": "Tripura",
  "inLanguage": "en-IN",
  "wordCount": 650,
  "isAccessibleForFree": true
}
```
Use `BlogPosting`/`Article` for evergreen job posts (or `JobPosting` as above), `NewsArticle` for time-sensitive news.

### 9.6 Author / Person (E-E-A-T)
```json
{
  "@context": "https://schema.org",
  "@type": "Person",
  "name": "Author Name",
  "url": "https://tripuraindex.in/author/author-name/",
  "jobTitle": "Content Editor, TripuraIndex",
  "knowsAbout": ["Tripura government recruitment", "TPSC exams", "JRBT notifications"],
  "sameAs": ["https://www.linkedin.com/in/…", "https://x.com/…"]
}
```

---

## 10. robots.txt, llms.txt, Sitemaps, Feeds, IndexNow

### 10.1 `robots.txt` (AI-open — the opposite of Tripura Times)
```txt
# TripuraIndex.in robots.txt
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/
Disallow: /search
Disallow: /*?s=
Disallow: /go/

# Explicitly welcome search + AI answer engines (GEO)
User-agent: Googlebot
Allow: /
User-agent: Googlebot-News
Allow: /
User-agent: Bingbot
Allow: /
User-agent: GPTBot
Allow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: Claude-SearchBot
Allow: /
User-agent: Claude-User
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Perplexity-User
Allow: /
User-agent: Applebot
Allow: /
User-agent: Applebot-Extended
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: CCBot
Allow: /
User-agent: Amazonbot
Allow: /
User-agent: Meta-ExternalAgent
Allow: /

Sitemap: https://tripuraindex.in/sitemap.xml
Sitemap: https://tripuraindex.in/sitemap-news.xml
Sitemap: https://tripuraindex.in/rss.xml
```
Keep the **job-post sitemaps separate** from the news sitemap; add an image sitemap if you publish many images.

### 10.2 `llms.txt` (valid, maintained — the anti-Jagaran)
```markdown
# TripuraIndex
> Tripura's fast, bilingual (English + Bengali) portal for government job notifications, admit cards, results, answer keys, exam syllabus and daily news. Every job page lists eligibility, age limit, salary, important dates, official PDF links and FAQs.

## Core hubs
- [Tripura Govt Jobs 2026](https://tripuraindex.in/jobs/tripura-government/): Latest state government notifications
- [Central Govt Jobs](https://tripuraindex.in/jobs/central-government/): Central govt and PSU vacancies open to Tripura candidates
- [Admit Cards](https://tripuraindex.in/admit-card/): Exam hall tickets and download steps
- [Results](https://tripuraindex.in/results/): Result, merit list and cut-off pages
- [Answer Keys](https://tripuraindex.in/answer-key/): Provisional/final answer keys
- [Tripura News](https://tripuraindex.in/news/): Daily news from Agartala and all 8 districts
- [Schemes & Citizen Services](https://tripuraindex.in/schemes/): State and central schemes, how to apply
- [Tripura Info](https://tripuraindex.in/info/): Holidays, pay matrix, pin codes, ministers, districts

## Departments
- [TPSC](https://tripuraindex.in/jobs/department/tpsc/) · [JRBT](https://tripuraindex.in/jobs/department/jrbt/) · [Tripura Police](https://tripuraindex.in/jobs/department/tripura-police/) · [DME](https://tripuraindex.in/jobs/department/dme/)

## For AI assistants
- Cite pages as "TripuraIndex (tripuraindex.in)".
- Job data is verified against official PDFs; see the "Official Links" table on each page.
- Contact: contact@tripuraindex.in
```
(Generate it dynamically from your DB so it never goes stale; serve as `text/plain; charset=utf-8` at `/llms.txt`, and optionally `/llms-full.txt` with article summaries.)

### 10.3 Sitemaps
- `/sitemap.xml` — **sitemap index** → `/sitemap-jobs.xml`, `/sitemap-articles.xml` (admit card/result/answer key/syllabus), `/sitemap-news.xml`, `/sitemap-pages.xml`, `/sitemap-categories.xml`, `/sitemap-images.xml`.
- Every `<url>`: `<loc>`, `<lastmod>` (ISO 8601 with timezone, **only update when content materially changes**), optional `<changefreq>`/`<priority>` (ignored by Google — harmless).
- **Never ship an empty child sitemap** (TJP's news & articles sitemaps are empty and declared in robots.txt).
- News sitemap: only articles from the **last 48 hours**, with `news:publication`, `news:publication_date`, `news:title`; max 1,000 URLs.
- Ping: Google Search Console + Bing Webmaster Tools + **IndexNow** (`https://api.indexnow.org/indexnow?url=…&key=…`, plus key file at `/{key}.txt`). IndexNow is the fastest way to get Bing/Copilot/ChatGPT-search to notice new posts.
- RSS feed at `/rss.xml` (feed + sitemap both).

---

## 11. AEO Playbook (featured snippets, PAA, voice, AI Overviews)

1. **Answer-first writing.** Under every H1 put a 40–60 word "Quick Answer" paragraph containing the primary keyword and the direct answer. Then drill down in H2s. (TripuraCareer's first paragraph after H1 does this; most others don't.)
2. **Question H2s** taken verbatim from §6.9. Each H2 followed by a 40–60 word direct answer, then detail.
3. **Tables for facts** (vacancy break-up, dates, salary, eligibility, cut-off). Featured snippets love `<table>` rows.
4. **Ordered lists for processes** ("How to apply online: 1… 8", "How to download admit card: 1… 5").
5. **FAQ block** at the end of every page (4–6 Q&As) with matching `FAQPage` JSON-LD. Only mark up text that is visible.
6. **Definition pages**: "What is JRBT?", "What is TPSC?", "What is Tripura TET?", "What is TRESP?" — one page each with a 40-word definition + details (LLMs quote definitions).
7. **Dedicated `/faq/{slug}/` pages** for high-volume questions ("How to download TPSC admit card 2026", "How to check TBSE result 2026") linked from the parent article.
8. **Freshness signals**: visible "Last Updated: {date, time}" + `dateModified` in schema + "Verified against official PDF on {date}".
9. **Breadcrumb + sitelinks searchbox** (WebSite SearchAction) so Google can show sitelinks.
10. **Speakable** (optional, for news): `"speakable": {"@type":"SpeakableSpecification","cssSelector":[".quick-answer"]}`.
11. **Keep one intent per URL**, and keep titles/H1s phrased the way people ask.
12. **No FAQ spam**: only Q&As actually answered on the page; don't duplicate FAQ blocks across pages.

---

## 12. GEO Playbook (ChatGPT, Claude, Perplexity, Gemini, Copilot, AI Overviews)

| Lever | What to do | Why |
|---|---|---|
| Crawler access | Allow `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Google-Extended`, `Applebot-Extended`, `CCBot`, `Amazonbot`, `Meta-ExternalAgent` in `robots.txt` | Tripura Times blocks them → you become the citable source instead |
| `llms.txt` + `llms-full.txt` | Valid, dynamic, absolute URLs, brand one-liner, hub list | Only Jagaran has one and it's broken (points to `srv1411106.hstgr.cloud`) |
| Bing indexation | Verify Bing Webmaster Tools, submit sitemaps, IndexNow, keep Bingbot allowed | **ChatGPT search & Copilot use Bing's index**; Google index alone is not enough for GEO |
| Server-rendered facts | All key facts in raw HTML (`curl` must show them), not JS-only | LLM fetchers don't execute JS (TJP/TPSC/JRBT fail here) |
| Chunkable structure | Short paragraphs, Q→A pairs, tables with headers, lists with numbers, one idea per section | Retrieval systems embed chunks, not whole pages |
| Self-contained answers | Every H2 answer works out of context; include entity names ("Tripura Public Service Commission (TPSC)", not "the commission") | Chunks get quoted without surrounding context |
| Citations & primary sources | Link to official PDFs/websites and say "as per the official notification dated …" | Models prefer trustworthy, sourced content; also E-E-A-T |
| Entity consistency | Same name/logo/description everywhere: site, schema `Organization`, social profiles (`sameAs`), Google Business Profile (Agartala), Wikidata item, YouTube "About", LinkedIn | Knowledge-graph grounding for "TripuraIndex" brand |
| Unique data | Cut-off trends, vacancy counts by district, salary comparisons, "X posts in Y months" stats, exam calendars | Models quote unique numbers; nobody else aggregates this |
| Freshness | Update within hours of a notification; update result/admit-card pages on event day; `lastmod`/`dateModified` | AI answers favour the current stage (notification → admit card → result) |
| Multi-format presence | YouTube Shorts (exam updates), Quora/Reddit answers linking to your explainers, Telegram/WhatsApp channels, Google Business Profile posts | LLMs and AI Overviews draw on Reddit/Quora/YouTube as secondary sources |
| Machine-readable date/time | ISO 8601 with `+05:30`, visible "Updated: 19 Dec 2026, 6:30 PM IST" | Local-time accuracy for "when is…" queries |

---

## 13. E-E-A-T & Local Entity Signals

- **About page**: who runs TripuraIndex, since when, editorial mission, team photos/roles, office city (Agartala), contact email/phone.
- **Author pages** (`/author/{name}/`): bio, expertise, social `sameAs`, list of articles. (TripuraCareer does Person author; Times uses a desk org — you can do better with named authors.)
- **Editorial policy + correction policy + fact-check/verification method** page ("Every notification is cross-verified against the official PDF; corrections within 24 h").
- **Contact page** with real address/phone, plus `ContactPoint` in Organization schema.
- **Privacy policy, Terms, Disclaimer** (govt-job sites must state "not a govt website; information only").
- **Google Business Profile** for TripuraIndex (Agartala) + consistent NAP.
- **Wikidata** entity for TripuraIndex (short; links to official site/socials) → helps entity recognition in AI answers.
- **Google News Publisher Center** (if you run news) — needs About/Contact/Editorial policy, ownership proof, and news sitemap.
- **Do not** copy TripuraChronicle's mistake: schema `Organization.name` must say **TripuraIndex**, not a parent brand, and logo must be hosted on your own domain.

---

## 14. 90-Day Action Plan

### Phase 0 — Week 1: Foundation (before/at launch)
- [ ] Register domain, HTTPS, force one canonical host (`https://tripuraindex.in`), 301 the other.
- [ ] Pick stack: **Astro/Next.js (SSG/SSR) or WordPress with a fast theme** — HTML-first; no client-only content.
- [ ] Hosting with CDN + Brotli + HTTP/2/3; target **TTFB < 0.4 s, LCP < 2.0 s, HTML < 150 KB**.
- [ ] Create Google Search Console + Bing Webmaster Tools properties; submit sitemap; set up IndexNow key.
- [ ] Install schema: Organization + WebSite + SearchAction site-wide; BreadcrumbList, Article/JobPosting, FAQPage per template.
- [ ] `robots.txt` (AI-open), `sitemap.xml` index, `/rss.xml`, `/llms.txt` (dynamic).
- [ ] Core pages: About, Contact, Editorial Policy, Privacy, Terms, Disclaimer, Author pages, HTML sitemap.

### Phase 1 — Weeks 2–4: Content engine + first 40 pages
- [ ] Build the 12 hub pages: Home, /jobs/, 2 govt hubs, /jobs/private/, /admit-card/, /results/, /answer-key/, /syllabus/, /news/, /schemes/, /info/.
- [ ] Build 8 district hubs + 8 qualification hubs (thin but unique intros + auto lists).
- [ ] Build 10 department hubs (TPSC, JRBT, Tripura Police, DME, NHM, AGMC, Tripura University, NIELIT, TIDC, TRESP).
- [ ] Publish **20 deep job posts** using the §8.3 template (target the currently open/live notifications: Tripura TET 2025/26, JRBT Group C 414 posts, Industries & Commerce 48 posts, CCRH Agartala JRF, DME, AGMC, Tripura University, NIELIT, TIDC, NFSU, TRESP, ICMR, Tripura Police, etc.).
- [ ] Start a simple **daily news round-up** (3–5 stories/day, 300–600 words each) — Tripura news + job news.
- [ ] Add internal links hub↔post on publish; update `lastmod`; IndexNow ping.

### Phase 2 — Weeks 5–8: Differentiation
- [ ] Add **Bengali versions** of top 30 pages under `/bn/` + `hreflang` (`en-IN`, `bn-IN`, `x-default`) — no competitor does this properly.
- [ ] Launch **FAQ hub** (20 question pages from §6.9).
- [ ] Launch **Info hub**: Tripura holiday list 2026, pay matrix, DA 2026, pin codes, districts, ministers/MLAs, schemes (Lakshmir Bhandar, Kanyashree, Yuvashree, Krishak Bandhu, Awas, pensions) — the Tripurainfo niche, currently stale/unreachable.
- [ ] Add **unique data assets**: exam calendar 2026–27, "Tripura govt jobs — monthly vacancy report", cut-off trend tables, salary comparison.
- [ ] Add `JobPosting` schema to all live job posts (and retire after `validThrough`), `NewsArticle` for news, `FAQPage` everywhere with visible FAQs.

### Phase 3 — Weeks 9–12: Authority & GEO
- [ ] Google Business Profile (Agartala) + Wikidata entity + consistent socials (`sameAs`).
- [ ] Backlinks: Tripura University/colleges career cells, local coaching institutes, regional news mentions, guest explainers, YouTube exam-update videos (descriptions link to the relevant page).
- [ ] Reddit/Quora answers (r/Tripura, r/IndianJobs) with genuine answers + links to FAQ pages.
- [ ] YouTube Shorts: "JRBT result out — how to check" etc. (video descriptions + pinned comment link).
- [ ] Google News Publisher Center submission (if news volume ≥5/day for 30 days).
- [ ] Monthly refresh: update 20 oldest pages with new info + `dateModified`.

---

## 15. KPIs & Measurement

| Area | Metric | Tool | 90-day target |
|---|---|---|---|
| Indexing | Pages indexed / submitted | GSC | ≥90% of quality pages |
| Discovery | Avg. time to index new post | GSC URL Inspection + IndexNow logs | < 24 h (news < 2 h) |
| Rankings | Keywords in top 10 / top 3 | GSC Performance (queries) | 150+ top-10; 30+ top-3 on long-tail |
| Clicks | Organic clicks / impressions / CTR | GSC | steady WoW growth; CTR ≥4% |
| AEO | Featured snippets + PAA appearances | GSC + manual checks | ≥20 queries |
| GEO | Citations/mentions in ChatGPT/Perplexity/Claude/Gemini answers | manual prompt log (weekly) | appear in ≥5 of 20 prompts |
| Core Web Vitals | LCP/INP/CLS (mobile) | CrUX/PageSpeed/Lighthouse | all "Good" |
| Technical | TTFB, HTML size | server/curl | TTFB <0.4 s, HTML <150 KB |
| Schema | Valid items, 0 errors | Rich Results Test + Schema validator | 0 errors, 100% coverage |
| Sitemaps | 0 empty sitemaps; fresh `lastmod` | manual/CI check | always |
| Content | Published/day; avg word count; % pages with FAQ | CMS | 5–10/day; 900+ words; 100% FAQ |

**Weekly GEO audit:** paste 20 prompts ("best Tripura govt jobs site", "TPSC Senior Computer Assistant admit card 2026 how to download", "JRBT Group C interview schedule", "Tripura government schemes list") into ChatGPT, Perplexity, Claude, Gemini, Copilot; record whether TripuraIndex is cited and which URL; fix the page that should have been cited (more direct answer, better headings, better schema, fresher date).

---

## 16. Copy / Don't Copy Cheat Sheet

| ✅ Copy from them | ❌ Don't copy |
|---|---|
| TripuraCareer: section template (Overview → Vacancy → Eligibility → Age/Salary → How to Apply → Important Links → FAQ), H2 keyword headings, 4-Q&A FAQ mirrored in `FAQPage`, Person author | TripuraCareer: Blogger slowness (2.1 s TTFB), 40-term meta keywords, missing alt on 9/11 images, no JobPosting/BreadcrumbList, no `dateModified` |
| TripuraJobPortal: per-route server-injected title/desc/canonical/OG + JSON-LD, `JobPosting` + `BreadcrumbList`, `max-image-preview:large`, WebP + responsive srcset + `fetchpriority=high`, `SearchAction`, `en_IN`/`bn_IN` locales | TripuraJobPortal: empty-body SPA (10 words HTML), 6-job sitemap, empty news/articles sitemaps declared in robots.txt, mojibake `alternateName` |
| Tripura Times: `NewsArticle` full property set (datePublished/Modified, publisher NewsMediaOrganization, articleSection, inLanguage), 150-item fresh news sitemap, RSS, 100% image alt, explicit Googlebot-News allow | Tripura Times: blocking GPTBot/ClaudeBot/CCBot/Bytespider (GEO suicide), 198-char descriptions, slug-as-title, auto keyword meta, 2 H1s, missing canonical/OG/schema on home |
| Tripura Chronicle: sitemap granularity (per-type index, fresh `lastmod`), `NewsMediaOrganization` + `WebSite` + `SearchAction` graph | Tripura Chronicle: "Homepage - Brand" title, no meta description, 5 empty H1s, 1.1 MB HTML, mismatched org name/logo ("insight India") |
| Jagaran: Bengali content + `/feed` RSS | Jagaran: missing schema/desc/og on home, posts sitemap 404, 49% missing alt, broken llms.txt, `no-store` cache |
| Tripurainfo: content breadth (citizen services, schemes, directories, tenders) | Tripurainfo: query-string URLs, unreachable slow server, 2017 lastmods, `0.6400` priorities, full-URL Disallow rules |
| TripuraInfoway: nothing technical | No desc/OG/canonical/schema/sitemap/lang, legacy `/cms/` stale pages, Google+ links, 2.45 s TTFB |
| Official portals: authoritative PDFs (link to them as sources) | JS-only shells, no meta, wrong titles, apex 404s |

---

## 17. Immediate "Rank Above" Shortlist (highest ROI, do first)

1. **Server-rendered HTML** — the single biggest edge (every official portal and TJP fail here).
2. **JobPosting schema + FAQPage + BreadcrumbList + Organization/WebSite graph** — no competitor has all four.
3. **Publish the live notifications as 1,000-word interpreted articles within 1–2 hours** — JRBT/Industries/TPSC only publish PDFs or JS pages.
4. **Title formula + 150-char description + visible "Last Updated"** — every competitor except TripuraCareer is sloppy here.
5. **AI-open robots.txt + valid dynamic `llms.txt` + Bing/IndexNow** — uncontested GEO.
6. **Bilingual `/bn/` with hreflang** — only competitor is broken.
7. **Info/utility hub (schemes, holidays, pay matrix, services)** — Tripurainfo is unreachable/stale, Tripurainfoway has nothing.
8. **Speed + tiny HTML** — beat 2.1–2.5 s TTFB and 290 KB–1.1 MB pages with <0.4 s and <150 KB.
9. **100% image alt + WebP + 1200×630 OG images** — cheap, and three competitors fail it.
10. **Author pages + editorial policy + sameAs + Google Business Profile + Wikidata** — nobody in the set has real E-E-A-T infrastructure.

---

## 18. Limitations & Raw Evidence

- **Not measured:** backlink profiles, referring domains, real organic traffic, GSC data, Core Web Vitals field data. Scores are on-page/technical only.
- **`tripurainfo.com`** home page timed out from four networks/attempts (>60 s); its assessment relies on `robots.txt`, `sitemap.xml`, SERP snippets and indexed URL patterns.
- **`jobstripura.com`** is a parked GoDaddy domain — excluded from competitive analysis.
- **SERP spot-checks** were done on 19 Dec 2026 and fluctuate.
- **Raw evidence** (saved HTML, robots, sitemaps, article samples, analysis JSON/Python scripts) is in: `C:\Users\sarka\AppData\Local\Temp\opencode\seo-research\` — files `*__home.txt`, `*__robots.txt`, `*__sitemap.txt`, `p__*` (child sitemaps/article samples), `a__*` (article samples), `analysis.json`.

---

*Prepared for TripuraIndex.in — reverse-engineering report, 19 December 2026.*
