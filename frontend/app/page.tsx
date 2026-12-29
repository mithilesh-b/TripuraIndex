import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import FireIcon from "@hugeicons/core-free-icons/FireIcon";
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon";
import { api } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";
import { t } from "@/lib/i18n";
import { topStories } from "./_home/top-stories";
import DiscoverTripura from "./_home/DiscoverTripura";
import BannerAd, { type BannerAdItem } from "./_home/BannerAd";
import LazySection from "./_home/LazySection";
import { BannerAdSkeleton, LeadStorySkeleton, LatestReportsSkeleton, NationalNewsSkeleton, NorthEastNewsSkeleton, SidebarSkeleton } from "./_home/HomeSkeletons";
import JobTrending from "@/components/JobTrending";
import ContentRefresh from "@/components/ContentRefresh";
import NewsPhoto from "@/components/NewsPhoto";
import { Byline, titleFor, type Story } from "./_home/shared";
import Icon from "@/components/Icon";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "/",
  "Tripura Govt Jobs, News, Admit Cards & Results",
  "Tripura Index brings verified Tripura news with source links, government and private job notices, admit cards, results, recruitment deadlines, district guides and tourism events.",
);

async function LeadStory({
  news,
  lang,
}: {
  news: Promise<any>;
  lang: "en" | "bn";
}) {
  const data = await news;
  const story: Story | undefined = data?.items?.[0];
  const bn = lang === "bn";
  if (!story)
    return (
      <section
        className={`${styles.panel} ${styles.leadPanel}`}
        role={data ? "region" : "alert"}
      >
        <h2 className={styles.headline}>
          {bn ? "ত্রিপুরার খবর ও চাকরি" : "Tripura news and jobs"}
        </h2>
        <p className={styles.meta}>
          {data
            ? bn
              ? "এই মুহূর্তে কোনো খবর নেই।"
              : "No stories available right now."
            : bn
              ? "খবর লোড করা যায়নি। আবার চেষ্টা করুন।"
              : "Could not load news. Please try again."}
        </p>
        <Link href="/news" className={styles.readStory}>
          {t(lang, "news")}
          <Icon icon={ArrowRight01Icon} size={15} />
        </Link>
      </section>
    );
  const summary = bn && story.summary_bn ? story.summary_bn : story.summary;
  return (
    <article className={`${styles.panel} ${styles.leadPanel}`}>
      {story.has_stored_image && (
        <div className={styles.leadMedia}>
          <NewsPhoto story={story} lang={lang} priority allowIllustrative={false} />
        </div>
      )}
      <div className={styles.leadCopy}>
        <span className={styles.leadKicker}>
          {bn ? "প্রধান খবর" : "The lead story"}
        </span>
        <Link href={`/news/${story.slug}`}>
          <h2 className={styles.headline}>{titleFor(story, lang)}</h2>
        </Link>
        {summary && <p className={styles.leadSummary}>{summary}</p>}
        <div className={styles.leadByline}>
          <Byline story={story} lang={lang} lead />
        </div>
        <Link href={`/news/${story.slug}`} className={styles.readStory}>
          {bn ? "খবরটি দেখুন" : "Read full story"}
          <Icon icon={ArrowRight01Icon} size={15} />
        </Link>
      </div>
    </article>
  );
}

async function HomeNews({
  news,
  lang,
}: {
  news: Promise<{ items: Story[] } | null>;
  lang: "en" | "bn";
}) {
  const data = await news;
  if (!data) return null;
  const items = data.items.slice(1, 9);
  if (!items.length) return null;
  const bn = lang === "bn";
  return (
    <section
      className={`${styles.panel} ${styles.newsPanel}`}
      aria-labelledby="latest-news-title"
    >
      <div className={styles.sidebarHeading}>
        <h2 id="latest-news-title">
          {bn ? "শীর্ষ খবর" : "Top news"}
        </h2>
        <Link href="/news">
          {bn ? "সব খবর" : "All news"}
          <Icon icon={ArrowRight01Icon} size={13} aria-hidden />
        </Link>
      </div>
      <ol className={styles.topStories}>
        {items.map((story) => (
          <li key={story.id}>
            <Link href={`/news/${story.slug}`}>
              <h3>{titleFor(story, lang)}</h3>
              <Byline story={story} lang={lang} />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function SectionNews({
  news,
  lang,
  section,
}: {
  news: Promise<{ items: Story[] } | null>;
  lang: "en" | "bn";
  section: "national" | "north-east";
}) {
  const data = await news;
  const items = data?.items || [];
  if (!items.length) return null;
  const bn = lang === "bn";
  const isNorthEast = section === "north-east";
  const titleId = isNorthEast ? "north-east-news-title" : "national-news-title";
  return (
    <section
      className={`${styles.panel} ${styles.newsPanel}`}
      aria-labelledby={titleId}
    >
      <div className={styles.sidebarHeading}>
        <h2 id={titleId}>
          {isNorthEast
            ? bn
              ? "উত্তর পূর্বাঞ্চলের খবর"
              : "North East news"
            : bn
              ? "জাতীয় খবর"
              : "National news"}
        </h2>
        <Link href={isNorthEast ? "/news/north-east" : "/news/national"}>
          {bn ? "সব খবর" : isNorthEast ? "All North East" : "All national"}
          <Icon icon={ArrowRight01Icon} size={13} aria-hidden />
        </Link>
      </div>
      <ul className={styles.nationalList}>
        {items.map((story) => (
          <li key={story.id}>
            <Link href={`/news/${story.slug}`}>
              <h3>{titleFor(story, lang)}</h3>
              <Byline story={story} lang={lang} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function LatestReports({
  news,
  lang,
}: {
  news: Promise<{ items: Story[] } | null>;
  lang: "en" | "bn";
}) {
  const data = await news;
  const items = data?.items || [];
  if (!items.length) return null;
  const bn = lang === "bn";
  return (
    <section
      className={`${styles.panel} ${styles.latestReports}`}
      aria-labelledby="more-news-title"
    >
      <div className={styles.sidebarHeading}>
        <h2 id="more-news-title">
          {bn ? "সর্বশেষ প্রতিবেদন" : "Latest reports"}
        </h2>
        <Link href="/news/local">
          {bn ? "সব স্থানীয় খবর" : "All local"}
          <Icon icon={ArrowRight01Icon} size={13} aria-hidden />
        </Link>
      </div>
      <div className={styles.reportList}>
        {items.map((story) => (
          <article key={story.id} className={styles.reportCard}>
            <div className={styles.reportLink}>
              <div className={styles.reportMedia}>
                <NewsPhoto story={story} lang={lang} compact />
              </div>
              <div className={styles.reportBody}>
                <p className={styles.reportKicker}>
                  {(story.category || "local-events").replaceAll("-", " ")}
                </p>
                <h3>
                  <Link href={`/news/${story.slug}`}>{titleFor(story, lang)}</Link>
                </h3>
                <Byline story={story} lang={lang} />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

async function BannerAdFeed({
  ads,
  lang,
}: {
  ads: Promise<BannerAdItem[] | null>;
  lang: "en" | "bn";
}) {
  const items = await ads;
  if (!items?.length) return null;
  return <BannerAd items={items} lang={lang} />;
}

export default function Home() {
  const lang = cookies().get("ti_lang")?.value === "bn" ? "bn" : "en";
  const bn = lang === "bn";
  // One snapshot per refresh keeps the lead and sidebar distinct.
  const news = api("/api/news?limit=60").then((data) =>
    Array.isArray(data?.items) ? { items: topStories(data.items) } : null,
  );
  // Keep the North East panel grounded in its own section and avoid repeats.
  const northeast = Promise.all([
    news,
    api("/api/news?section=north-east&limit=40"),
  ]).then(([top, data]) => {
    if (!Array.isArray(data?.items)) return null;
    const shown = new Set((top?.items || []).map((story) => story.id));
    return {
      items: data.items
        .filter((story: Story) => !shown.has(story.id))
        .slice(0, 8),
    };
  });
  // Keep the national panel grounded in the national section and avoid
  // repeating stories already listed in Top news or North East news.
  const national = Promise.all([
    news,
    northeast,
    api("/api/news?section=national&limit=20"),
  ]).then(([top, northeastNews, data]) => {
    if (!Array.isArray(data?.items)) return null;
    const shown = new Set(
      [...(top?.items || []), ...(northeastNews?.items || [])].map(
        (story) => story.id,
      ),
    );
    return {
      items: data.items.filter((story: Story) => !shown.has(story.id)).slice(0, 8),
    };
  });
  // Latest reports stay local to Tripura and avoid repeating the lead/Top news.
  const local = Promise.all([
    news,
    api("/api/news?section=local&limit=20"),
  ]).then(([top, data]) => {
    if (!Array.isArray(data?.items)) return null;
    const shown = new Set((top?.items || []).map((story) => story.id));
    return {
      items: data.items.filter((story: Story) => !shown.has(story.id)).slice(0, 3),
    };
  });
  const bannerAds = api("/api/advertisements?placement=homepage&limit=6").then(
    (data) =>
      Array.isArray(data?.items)
        ? data.items.filter(
            (item: BannerAdItem) => Boolean(item?.slug && item?.title),
          )
        : null,
  );
  return (
    <div className={styles.canvas}>
      <div className={`container-x ${styles.home}`}>
        <div className={styles.portalGrid}>
          <div className={styles.portalCenter}>
            <DiscoverTripura bn={bn} />
            <Suspense fallback={<LeadStorySkeleton />}>
              <LeadStory news={news} lang={lang} />
            </Suspense>
            <Suspense fallback={<LatestReportsSkeleton />}>
              <LatestReports news={local} lang={lang} />
            </Suspense>
            <Suspense fallback={<BannerAdSkeleton />}>
              <BannerAdFeed ads={bannerAds} lang={lang} />
            </Suspense>
            <div className={`${styles.panel} ${styles.jobColumn}`}>
              <LazySection section="jobs" lang={lang} label={t(lang, "jobs")} />
              <JobTrending
                lang={lang}
                className={styles.trendingRow}
                icons={{
                  flame: <Icon icon={FireIcon} size={15} />,
                  zap: <Icon icon={FlashIcon} size={12} />,
                }}
              />
            </div>
          </div>
          <aside className={styles.portalLeft} aria-label={bn ? "শীর্ষ, উত্তর পূর্বাঞ্চল ও জাতীয় খবর" : "Top news, North East news and national news"}>
            <Suspense fallback={<SidebarSkeleton />}>
              <HomeNews news={news} lang={lang} />
            </Suspense>
            <Suspense fallback={<NorthEastNewsSkeleton />}>
              <SectionNews news={northeast} lang={lang} section="north-east" />
            </Suspense>
            <Suspense fallback={<NationalNewsSkeleton />}>
              <SectionNews news={national} lang={lang} section="national" />
            </Suspense>
          </aside>
          <aside
            className={styles.portalRight}
            aria-label={bn ? "বিজ্ঞাপন ও চাকরির আপডেট" : "Advertisements and job alerts"}
          >
            <div id="advertise" className={`${styles.advertiseStack} scroll-mt-36`}>
              <div id="local-offers" className="scroll-mt-36">
                <LazySection
                  section="ads"
                  lang={lang}
                  label={bn ? "বিজ্ঞাপন" : "Advertisements"}
                  hideSkeleton
                />
              </div>
              <div id="local-offers-square" className="scroll-mt-36">
                <LazySection
                  section="ads-square"
                  lang={lang}
                  label={bn ? "বিজ্ঞাপন" : "Advertisements"}
                  hideSkeleton
                />
              </div>
            </div>
            <div className={styles.alertSlot}>
              <LazySection
                section="job-alerts"
                lang={lang}
                label={bn ? "চাকরির আপডেট" : "Hot job alerts"}
              />
            </div>
          </aside>
        </div>
        <div className={styles.categoriesWrap}>
          <LazySection
            section="job-categories"
            lang={lang}
            label={bn ? "নিয়োগ বিভাগ" : "Recruitment categories"}
          />
        </div>
        <div className={`${styles.panel} ${styles.deadlinePanel}`}>
          <LazySection
            section="deadlines"
            lang={lang}
            label={t(lang, "calendar")}
          />
        </div>
        <div className={styles.resourcesGrid}>
          <div className={`${styles.panel} ${styles.resourcePanel}`}>
            <LazySection
              section="education"
              lang={lang}
              label={t(lang, "edu")}
            />
          </div>
          <div className={`${styles.panel} ${styles.resourcePanel}`}>
            <LazySection
              section="schemes"
              lang={lang}
              label={t(lang, "schemes")}
            />
          </div>
        </div>
        <div className={styles.districtsWrap}>
          <LazySection
            section="districts"
            lang={lang}
            label={t(lang, "explore")}
          />
        </div>
        <section className={styles.newsletter}>
          <div>
            <h2>{t(lang, "newsletter")}</h2>
            <p>
              {bn
                ? "চাকরির সময়সীমা ও আপনার জেলার খবর পান।"
                : "Get job deadline reminders and news from your district."}
            </p>
          </div>
          <Link href="/account">
            {bn ? "ফ্রি অ্যাকাউন্ট খুলুন" : "Create a free account"}
            <Icon icon={ArrowRight01Icon} size={15} />
          </Link>
        </section>
        <p className={styles.photoNote}>
          {bn
            ? "প্রকাশকের ছবি মূল উৎসের স্বীকৃতিসহ দেখানো হয়; অন্য ছবিগুলি প্রতীকী এবং ঘটনার ছবি নয়।"
            : "Publisher photos are credited to the original source; other images are illustrative and do not depict the reported event."}{" "}
          <Link href="/photo-credits">
            {bn ? "ছবির উৎস ও লাইসেন্স" : "Photo credits & licenses"}
          </Link>
        </p>
      </div>
    </div>
  );
}
