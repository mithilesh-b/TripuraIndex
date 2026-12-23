import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import FireIcon from "@hugeicons/core-free-icons/FireIcon";
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import { api, siteUrl } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";
import { t } from "@/lib/i18n";
import { JsonLd } from "@/components/Cards";
import AdvertisingEnquiry from "@/components/AdvertisingEnquiry";
import { topStories } from "./_home/top-stories";
import DiscoverTripura from "./_home/DiscoverTripura";
import LazySection from "./_home/LazySection";
import { LeadStorySkeleton, SidebarSkeleton } from "./_home/HomeSkeletons";
import JobTrending from "@/components/JobTrending";
import ContentRefresh from "@/components/ContentRefresh";
import { Byline, titleFor, type Story } from "./_home/shared";
import Icon from "@/components/Icon";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "/",
  "Tripura News, Jobs & Tourism",
  "Read Tripura headlines with source links. Find government and private job notices, recruitment deadlines, district guides and tourism events.",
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
  const items = data.items.slice(1, 5);
  if (!items.length) return null;
  const bn = lang === "bn";
  return (
    <section
      className={`${styles.panel} ${styles.newsPanel}`}
      aria-labelledby="latest-news-title"
    >
      <div className={styles.sidebarHeading}>
        <h2 id="latest-news-title">
          {bn ? "গুরুত্বপূর্ণ খবর" : "Top stories"}
        </h2>
        <Link href="/news">
          {bn ? "সব খবর" : "All news"}
          <Icon icon={ArrowRight01Icon} size={13} aria-hidden />
        </Link>
      </div>
      <ol className={styles.topStories}>
        {items.map((story, index) => (
          <li key={story.id}>
            <span aria-hidden>
              {new Intl.NumberFormat(bn ? "bn-IN" : "en-IN", {
                minimumIntegerDigits: 2,
              }).format(index + 1)}
            </span>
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

export default function Home() {
  const lang = cookies().get("ti_lang")?.value === "bn" ? "bn" : "en";
  const bn = lang === "bn";
  // One snapshot per refresh keeps the lead and sidebar distinct.
  const news = api("/api/news?limit=60").then((data) =>
    Array.isArray(data?.items) ? { items: topStories(data.items) } : null,
  );
  return (
    <div className={styles.canvas}>
      <div className={`container-x ${styles.home}`}>
        <ContentRefresh
          pauseWhile={
            '#tripura-film[data-view="player"], #tripura-film[data-view="ended"]:focus-within'
          }
        />
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${siteUrl}/#publisher`,
                name: "Tripura Index",
                url: siteUrl,
                logo: `${siteUrl}/icon.svg`,
              },
              {
                "@type": "WebSite",
                "@id": `${siteUrl}/#website`,
                name: "Tripura Index",
                url: siteUrl,
                inLanguage: ["en", "bn"],
                publisher: { "@id": `${siteUrl}/#publisher` },
              },
            ],
          }}
        />
        <DiscoverTripura bn={bn} />
        <div className={styles.dashboard}>
          <Suspense fallback={<LeadStorySkeleton />}>
            <LeadStory news={news} lang={lang} />
          </Suspense>
          <div className={styles.alertSlot}>
            <LazySection
              section="job-alerts"
              lang={lang}
              label={bn ? "চাকরির আপডেট" : "Hot job alerts"}
            />
          </div>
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
          <aside className={styles.sidebar}>
            <Suspense fallback={<SidebarSkeleton />}>
              <HomeNews news={news} lang={lang} />
            </Suspense>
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
        <section
          id="advertise"
          aria-label={t(lang, "advertise")}
          className={`${styles.adsWrap} scroll-mt-36`}
        >
          <div id="local-offers" className="scroll-mt-36">
            <LazySection section="ads" lang={lang} label={t(lang, "ads")} hideSkeleton />
          </div>
          <AdvertisingEnquiry
            lang={lang}
            className={styles.adEnquiry}
            arrowIcon={<Icon icon={ArrowRight01Icon} size={16} />}
            closeIcon={<Icon icon={ArrowUp02Icon} size={16} />}
          />
        </section>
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
            ? "খবরের ছবিগুলি প্রতীকী; সংশ্লিষ্ট ঘটনার ছবি নয়।"
            : "News photos are illustrative and do not depict the reported event."}{" "}
          <Link href="/photo-credits">
            {bn ? "ছবির উৎস ও লাইসেন্স" : "Photo credits & licenses"}
          </Link>
        </p>
      </div>
    </div>
  );
}
