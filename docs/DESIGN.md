# Tripura Index design guide

Tripura Index is a bilingual news and jobs portal. Give the lead story the strongest visual weight through typography and a restrained panel. Keep jobs, deadlines and local updates easy to scan with aligned titles, short metadata and thin dividers. Reserve prominent color for actions, dates and status labels. Do not display publisher news photos without documented permission.

Use this guide when adding a page or changing a shared component. The linked source files define the live values. Update this guide alongside changes to those files.

## Color tokens

### Page and homepage themes

[Global CSS](../frontend/app/globals.css) sets the page colors. [Chrome](../frontend/components/Chrome.tsx) toggles `.dark` on `<html>`. The accent, muted and rule variables are shared by the homepage and inner pages.

| CSS variable | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#FFFFFF` | `#08161E` | Page background |
| `--fg` | `#14242E` | `#E8EEF2` | Body text and inherited headings |
| `--accent` | `#096E66` | `#8CDED2` | Homepage links, hover states and deadlines |
| `--muted` | `#566571` | `#AFBEC8` | Homepage summaries, sources and dates |
| `--rule` | `#DCE2E6` | `#314751` | Homepage row dividers and borders |
| `--surface` | `#FFFFFF` | `#0E2633` | Listing cards, forms and inputs |
| `--surface-soft` | `#F7FAF9` | `#102D39` | Filter panels and empty states |

Inside the homepage, use `text-[var(--accent)]`, `text-[var(--muted)]` and `border-[var(--rule)]`. The Tailwind class `text-muted` uses a fixed color, so it will look different in dark mode.

### Shared Tailwind palette

[Tailwind configuration](../frontend/tailwind.config.ts) defines these fixed colors. Use the same names with `bg-`, `text-` and `border-`. Add a `dark:` variant where the surface changes.

| Token | Hex | Typical use |
| --- | --- | --- |
| `primary` | `#0B1F2A` | Navy footer, primary buttons and logo text |
| `secondary` | `#1E8E86` | Brand teal, focus outlines and selected map districts |
| `paper` | `#FAFBFB` | Off-white background and app launch screen |
| `ink` | `#17212B` | Dark text on light surfaces and input text |
| `muted` | `#64707A` | Secondary text on light cards |
| `line` | `#E3E8EA` | Default card and navigation borders |

For new buttons with small white labels, prefer `bg-teal-700 hover:bg-teal-800` (`#0F766E` → `#115E59`), as used in the [advertising enquiry](../frontend/components/AdvertisingEnquiry.tsx). White on `teal-700` has a contrast ratio of 5.47 to 1. White on the existing `.btn-teal` background has a ratio of 3.99 to 1.

### Component colors

| Component | Treatment |
| --- | --- |
| [Logo](../frontend/components/Logo.tsx) | Standard gradient `#16266B` → `#0E4A5A` → `#1E8E86`. On dark surfaces use the `light` prop for `#FFFFFF` → `#B8EEE7` → `#65CEC0`. Stops are 0%, 45% and 100%. |
| [Job status](../frontend/components/Cards.tsx) | Open uses `secondary` on `#EAF4F2`, closing soon uses `red-600` on `red-50`, closed uses `muted` on `gray-100`. Always show the status in words. |
| Bengali translation pending | Background `#FFF7E6` with border `#F0D9A8`. Keep the original text available. |
| [District map](../frontend/components/DistrictMap.tsx) | Fill `#E4F0EE`, hover `#BFE6E0`, outline `#5FA8A0`. Selected districts use `secondary` with a `primary` outline. |

## Typography

[Root layout](../frontend/app/layout.tsx) loads local Fontsource files. The Tailwind families `font-sans`, `font-display` and `font-bn` share the stack `Poppins, "Hind Siliguri", system-ui, sans-serif`. This lets Latin and Bengali text sit together on one line.

| Script | Family | Loaded weights |
| --- | --- | --- |
| Latin | Poppins | 400 regular, 500 medium, 600 semibold, 700 bold, 800 extra bold |
| Bengali | Hind Siliguri | 400 regular, 500 medium, 600 semibold, 700 bold |

### Homepage type scale

Pixel equivalents assume a 16px root size. Keep the fluid sizes in CSS so headlines scale between mobile and desktop.

| Role | Size | Weight | Line height and details |
| --- | --- | --- | --- |
| Lead headline, `.headline` | `clamp(1.55rem, 2.55vw, 2.125rem)` | 700 | 1.23, tracking `-0.024em` |
| Section heading, `.sectionTitle h2` | `clamp(1.125rem, 1.65vw, 1.375rem)` | 600 | 1.3, tracking `-0.025em` |
| Latest news title | 15px, 16px from 1280px | 600 | 1.45 below 1280px, tracking `-0.01em` |
| Lead summary | 15px | 400 | 1.625, up to three lines |
| Job title | 15px | 500 | 1.625, let the title wrap |
| Deadline day and month | 20px and 12px | 600 and 500 | Stack in a 64px date column |
| Byline and metadata, `.meta` | 13px, 12px at 480px and below | 400 | 1.55, wrap between items |
| Section action | 13px | 500 | Accent color and a 15px arrow |

Use one `h1` for the page, `h2` for sections and `h3` for items. The [shared homepage components](../frontend/app/_home/shared.tsx) provide `Heading`, `Byline` and `titleFor` for bilingual titles and consistent spacing.

## Layout and spacing

- Center pages with `.container-x`. Its 1360px maximum width includes 16px padding on each side, leaving up to 1328px for content. The shared header is 56px tall on mobile and 64px on desktop, with compact 36px desktop navigation links.
- The header wordmark stays visible at all widths. The logo mark beside it appears at 360px with a height of 28px, grows to 36px at 640px and reaches 44px at 768px.
- Separate [homepage sections](../frontend/app/page.tsx) by 40px, increasing to 48px at 768px. Use 32px between stacked lead and recruitment panels.
- Align the section title and its action on the baseline. Leave 10px above a 2px rule in the current text color. Use 1px `--rule` dividers between list rows and 14–16px vertical padding per row.
- Keep homepage lists on the page background. Use bordered cards for standalone items on listing pages, forms and account panels.
- Inner pages use `.site-page` with the shared `.ui-title`, `.ui-eyebrow`, `.ui-subtitle`, `.ui-section-title`, `.ui-meta`, and `.ui-rows` styles. Use `.ui-panel` for standalone content, `.ui-filter` for search controls, and `.ui-chip` for filter links. Mark the active chip with `aria-current="page"`.
- Inner-page titles and detail headlines use `--page-title-size: clamp(1.5rem, 2vw, 1.75rem)` (24–28px), shared by `.ui-title` and `PageHeader`, with weight 600 and line height 1.25. Status titles use 22–24px. The recruitment category heading uses the shared section-heading scale (18–22px, weight 600) on both the homepage and inner pages. The homepage lead keeps its own headline scale.
- Inner page introductions use the same restrained teal wash as the homepage lead. Sign-in pages and authentication status routes use the shared surface, type scale, and `.ui-status-panel` treatment.

| Viewport | Layout change |
| --- | --- |
| Below 375px | Single-column content and sample banners. |
| From 375px | Sample banners use two columns. |
| From 640px (`sm`) | More stories use two columns with images above titles. |
| From 768px (`md`) | Latest news, education and schemes use two-column layouts. Published advertisements use three columns. |
| From 1024px (`lg`) | Desktop navigation replaces the mobile menu and bottom bar. Jobs and deadlines split 1.5fr to 1fr with a 40px gap. The lead uses the same split when it has an image and a latest-news sidebar. That sidebar becomes a single list. More stories and sample banners use four columns. |
| From 1280px (`xl`) | Desktop navigation increases from 13px to 14px and latest news titles from 15px to 16px. |

## Images and advertising

| Placement | Size and crop |
| --- | --- |
| Lead story | Full width, 16:9, `object-cover`, centered horizontally at 35% vertically. Give only the lead image high fetch priority. |
| Latest news | 4:3, 28% of row width, maximum 128px, `object-cover`. |
| [More stories](../frontend/app/_home/MoreStories.tsx) | 4:3 thumbnail at 28% width on mobile. From 640px use a full-width 16:9 crop. |
| Published ad | 16:9 with `object-contain` so the entire creative stays visible. Keep the sponsored label. |
| [Sample banners](../frontend/components/SampleBanners.tsx) | 720 × 720 WebP artwork, square by default and 4:5 from 375px to just below 500px. Keep promotional colors inside the banners and label the group as samples. |

Use [ContentImage](../frontend/components/ContentImage.tsx) for homepage stories. It applies a 6px radius, lazy-loads secondary images and removes missing or broken images. Check that headlines still align when no photo is available.

## Shared controls and states

Recruitment browsing uses [JobCategories](../frontend/components/JobCategories.tsx)
on the homepage and jobs listings. Show one card per row on phones, two from
640px, and four from 1280px. Use blue icon backgrounds, teal count badges, the
shared surface/border tokens and a visible selected-category border. Unknown
counts display an em dash. [JobTrending](../frontend/components/JobTrending.tsx)
contains curated search shortcuts with wrapping blue pills and a teal walk-ins
pill; these are not an analytics ranking. Preserve the selected filter values
after navigation and keep the skeleton grid aligned with the loaded cards.

| Pattern | Implementation |
| --- | --- |
| `.card` | 16px radius, 1px `line` border, white background, `0 1px 2px rgba(11,31,42,.05)` shadow. Dark cards use `#0E2633` with a `#1D3A49` border. |
| `.btn` | Pill shape, 10px vertical and 18px horizontal padding, 8px icon gap, weight 600, white on `primary`. |
| `.input` | 10px radius, 10px vertical and 12px horizontal padding, `#D8E1E5` border, `ink` on white. The shared input stays light in dark mode. |
| Keyboard focus | Keep the visible 2px `secondary` outline with a 2px offset. |
| [Lazy sections](../frontend/app/_home/LazySection.tsx) | Reserve space while loading. Start fetching within 300px of the viewport. Keep retry controls inside the failed section. Respect reduced motion for placeholder animations. |
| [Skeletons](../frontend/components/Skeleton.tsx) | Match the loaded layout: text rows, date columns, advertisement ratios and map dimensions. Use `LoadingRegion` to announce loading once and hide decorative shapes from assistive technology. Shimmer adapts to dark mode and stops with reduced motion. |
| [Page loading](../frontend/components/PageSkeleton.tsx) | Each page has a route loading boundary. Use a matching page shape; category routes select a list shape. Keep already loaded headings, filters and navigation available while independent sections load. |

Client-side read requests use [useRemoteData](../frontend/lib/useRemoteData.ts) where applicable. It cancels superseded requests, ignores stale responses and exposes loading, error and retry states. Empty states appear only after a successful response. A request times out after 20 seconds so a retry can replace an indefinite skeleton. Homepage feeds and the district GeoJSON use the same timeout and cancellation behavior.

## Review before shipping

The homepage pairs a lead story with active job alerts. Recruitment cards sit beside a numbered, text-only Top stories list. Trending topics and district links share a full-width panel above the recruitment categories. Phone layouts stack the panels and use compact job rows. The sidebar shows source and date when available, with no thumbnail or missing-image message.

Each refresh ranks the latest 60 published items together. The English and Bengali headline rules give priority to emergency warnings, public services, recruitment and local coverage. Priority carries a limited time advantage, so old alerts give way to newer reports. The lead, four sidebar stories and four additional stories share one selection, excluding repeated IDs, slugs, source links and normalized headlines. The news archive remains chronological. Different wording or translations can still describe the same event.

Typography uses locally served Google **Poppins**, with **Hind Siliguri** for Bengali glyphs. `globals.css` defines `--font-ui` and shared section title size, weight, line-height and tracking tokens. Homepage, shared page-heading modules and ordinary section headings use those tokens. Lead headlines, article/card titles and compact badge labels retain their own hierarchy while using the same font family.

News photographs use a reviewed local library, responsive variants and visible attribution. The homepage omits unmatched images. See [photo policy and rights records](NEWS-PHOTOS.md).

- Check English, Bengali and mixed-script titles in light and dark mode.
- Test a narrow phone, tablet and desktop. Check long headlines, dates, navigation and missing images for clipping or horizontal scrolling.
- Tab through links and form controls. Confirm that status labels and sponsored content remain clear without relying on color alone.

## Home screen and shared chrome theme (2026 refresh)

Only the home route and the shared header/footer chrome are restyled. [home.module.css](../frontend/app/home.module.css) scopes a flat, print-inspired palette (cool newsprint, white panels, ink, one vermilion accent) to the `.canvas` wrapper and overrides the shared `--accent`, `--surface`, `--glass-*` and map tokens inside it so [JobCategories](../frontend/components/JobCategories.tsx), [JobTrending](../frontend/components/JobTrending.tsx), cards and the map pick up the home look without changing other pages. Dark mode overrides live under `:global(.dark) .canvas`.

The header, footer, mobile bottom navigation and Ask trigger use matching `--chrome-*` tokens defined in [globals.css](../frontend/app/globals.css) and the markup in [Chrome.tsx](../frontend/components/Chrome.tsx). They are flat white/dark surfaces with hairline rules, no blur or shadow, Newsreader wordmark and footer headings, Instrument Sans UI text, vermilion accents and Hugeicons iconography. The body pages keep their existing blue theme; the chrome scopes its own overrides so it matches the home screen on every route.

The home surface uses solid colors only: no gradients, no box shadows, no decorative motion (the live dot ping and CSS transitions are disabled inside `.canvas`), and 2px corners instead of pills. Hover feedback is limited to color, border-color and underline changes. Light mode uses white panels on newsprint with vermilion rules and buttons — no large black backgrounds; the hero, advertising enquiry and newsletter are white bordered panels.

[layout.tsx](../frontend/app/layout.tsx) loads **Newsreader Variable**, **Noto Serif Bengali** and **Instrument Sans Variable** alongside the existing Poppins/Hind Siliguri stack so the chrome and home display type render on every route without changing body copy elsewhere. Home-owned icons and the home variants passed into shared widgets use **Hugeicons** (`@hugeicons/core-free-icons` rendered by [Icon.tsx](../frontend/components/Icon.tsx)). The hero is a white editorial panel with the Discover Tripura film poster, numbered film-location list, explore CTA and the live event strip. Below it, the page flows through lead story and alerts, jobs and text-only Top Stories, recruitment categories, a two-column deadline grid, education and schemes, advertising enquiry, districts, newsletter and the photo note. The placeholder sample banners are not shown on the home page.

Keep the home page structural contract covered by [loading.test.mjs](../frontend/tests/loading.test.mjs): streaming skeletons arrive before feeds, the hero keeps its `h1` and event strip, the sidebar stays text-only with four items, and the lead article never renders a news photo. The film player must stay click-to-load (no iframe before interaction) and respect reduced motion. The poster opens a native modal dialog that embeds the YouTube film (`4pRPDK-AUtE`) only while open; Escape, the backdrop and the close button dismiss it and return focus to the poster.

Home loading placeholders live in [HomeSkeletons.tsx](../frontend/app/_home/HomeSkeletons.tsx) and reuse the loaded section classes and home skeleton tokens so each lazy/Suspense state has the same height as its final content (alerts, job cards, categories, two-column deadlines, fixed-height map viewport, live event strip, lead story and sidebar). The advertising enquiry is static and renders immediately; only the real ads list is lazy. Education and schemes keep their panels and show an honest empty state when the API returns no rows, so no section collapses after loading.

## Tourism and news pages

[tourism/page.tsx](../frontend/app/tourism/page.tsx) and [tourism.module.css](../frontend/app/tourism/tourism.module.css) carry the same flat editorial styling onto `/tourism`: newsprint shell, ink/vermilion tokens, Newsreader and Noto Serif Bengali headings, Instrument Sans UI, Hugeicons, 2px corners, no shadows or decorative motion. The hero is a split copy/photo panel with the featured Ujjayanta Palace; the festival/events sidebar sits on the right on desktop, followed by the places grid and the official destinations directory. [tourism/loading.tsx](../frontend/app/tourism/loading.tsx) mirrors the same layout with flat skeleton blocks. Keep the credited `<img>` count (10), exact `Explore Tripura` h1, festival dates and live-event markup covered by `loading.test.mjs`.

[news/page.tsx](../frontend/app/news/page.tsx) and [news.module.css](../frontend/app/news/news.module.css) apply the same tokens to the `/news` listing: masthead with title and flat search bar, inline category filter row, featured first story spanning two columns on tablet/desktop, and restyled [NewsPhoto](../frontend/components/NewsPhoto.tsx) figures with square corners and no image zoom. Error and empty states keep their required copy. [news/loading.tsx](../frontend/app/news/loading.tsx) mirrors the masthead and card grid with flat skeleton blocks.

[jobs/page.tsx](../frontend/app/jobs/page.tsx) delegates to [JobsListing](../frontend/components/JobsListing.tsx) with [jobs-listing.module.css](../frontend/components/jobs-listing.module.css): flat masthead, restyled shared recruitment categories and trending shortcuts (with Hugeicons overrides), inline type tabs, bordered filter panel, editorial job rows with serif titles and flat status badges, and bordered pagination. Query building, filters, update badges, pagination links and official portal links keep their tested behaviour. [jobs/loading.tsx](../frontend/app/jobs/loading.tsx) mirrors the category cards, filter panel and job grid with flat skeleton blocks.

[recruitment-calendar/page.tsx](../frontend/app/recruitment-calendar/page.tsx) and [calendar.module.css](../frontend/app/recruitment-calendar/calendar.module.css) restyle the interactive calendar in the same flat theme: masthead, flat Month/List toggle, filter grid, muted kind legend, bordered month grid with left-accent event bars, and flat event cards with square action buttons. ICS export, Google Calendar links, countdown, filters, loading skeletons and error/empty/retry states are unchanged functionally. [recruitment-calendar/loading.tsx](../frontend/app/recruitment-calendar/loading.tsx) mirrors the controls, calendar and event cards. The shared footer now sits flush without a mesh gap on the redesigned routes (`/`, `/tourism`, `/news`, `/jobs`, `/recruitment-calendar`, `/districts`, `/advertisements`).

[districts/page.tsx](../frontend/app/districts/page.tsx) and [districts.module.css](../frontend/app/districts/districts.module.css) restyle the districts directory: editorial masthead, flat map panel using the shared DistrictMap with Hugeicons controls, hairline district rows, and FAQ rows. [districts/loading.tsx](../frontend/app/districts/loading.tsx) adds a matching flat map/list skeleton.

[advertisements/page.tsx](../frontend/app/advertisements/page.tsx) and [advertisements.module.css](../frontend/app/advertisements/advertisements.module.css) restyle the ads directory: editorial masthead with CTA, flat filter bar, sponsored card grid with serif titles and square corners, and a matching empty state; [advertisements/loading.tsx](../frontend/app/advertisements/loading.tsx) mirrors the masthead, filters and card grid.

The remaining inner pages share the editorial layer defined in [globals.css](../frontend/app/globals.css): newsprint/ink/vermilion tokens, Newsreader/Noto Serif Bengali display headings, Instrument Sans UI text, flat panels, square chips/buttons/inputs, no shadows or backdrop blur, and flat skeleton blocks in [skeleton.module.css](../frontend/components/skeleton.module.css). Shared building blocks ([Cards](../frontend/components/Cards.tsx), [NewsPhoto](../frontend/components/NewsPhoto.tsx), [AuthShell](../frontend/components/AuthShell.tsx), [SocialAuth](../frontend/components/SocialAuth.tsx), [ExploreMap](../frontend/components/ExploreMap.tsx) and [AskPanel](../frontend/components/AskPanel.tsx)) were updated to match, covering detail pages (`/news/[slug]`, `/jobs/[slug]`, `/districts/[slug]`, `/advertisements/[slug]`), `/explore-tripura`, `/search`, `/education`, `/schemes`, `/advertise`, `/account`, `/admin`, auth screens, policy/credits pages and status callbacks.
