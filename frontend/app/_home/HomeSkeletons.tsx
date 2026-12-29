import type { CSSProperties, ReactNode } from 'react';
import styles from '../home.module.css';

type SkProps = {
  w?: number | string;
  h?: number | string;
  className?: string;
  style?: CSSProperties;
};

function Sk({ w, h, className = '', style }: SkProps) {
  return <span aria-hidden="true" className={`${styles.sk} ${className}`.trim()} style={{ width: w, height: h, ...style }} />;
}

function HomeLoading({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={styles.skContents}>{children}</div>
    </div>
  );
}

export function LiveStripSkeleton({ bn = false }: { bn?: boolean }) {
  return (
    <HomeLoading label={bn ? 'ইভেন্ট লোড হচ্ছে…' : 'Loading events…'} className={styles.liveStrip}>
      <span className={styles.liveHeading}>
        <Sk w={15} h={15} />
        <Sk w={78} h={10} />
      </span>
      <ul className={styles.liveItems}>
        <li><Sk w={210} h={14} /></li>
      </ul>
      <span className={`${styles.liveSchedule} ${styles.skSchedule}`}>
        <Sk w={84} h={11} />
      </span>
    </HomeLoading>
  );
}

export function LeadStorySkeleton() {
  return (
    <HomeLoading label="Loading the lead story…" className={`${styles.panel} ${styles.leadPanel}`}>
      <div className={`${styles.leadCopy} ${styles.skLead}`}>
        <Sk w={104} h={11} className={styles.skKicker} />
        <div className={styles.skHeadline}>
          <Sk w="94%" h={34} />
          <Sk w="84%" h={34} />
          <Sk w="58%" h={34} />
        </div>
        <div className={styles.skSummary}>
          <Sk w="100%" h={12} />
          <Sk w="76%" h={12} />
        </div>
        <div className={styles.skByline}>
          <Sk w={86} h={11} />
          <Sk w={64} h={11} />
          <Sk w={52} h={11} />
        </div>
        <Sk w={132} h={38} className={styles.skButton} />
      </div>
    </HomeLoading>
  );
}

export function LatestReportsSkeleton() {
  return (
    <HomeLoading label="Loading more news…" className={`${styles.panel} ${styles.latestReports}`}>
      <div className={styles.sidebarHeading}>
        <Sk w={142} h={24} />
        <Sk w={58} h={12} />
      </div>
      <div className={styles.reportList}>
        {[0, 1, 2].map(index => (
          <div key={index} className={`${styles.reportCard} ${styles.skReportCard}`}>
            <Sk w={78} h={78} />
            <div className={styles.skStoryBody}>
              <Sk w="34%" h={10} />
              <Sk w={index === 1 ? '82%' : '94%'} h={13} style={{ marginTop: 7 }} />
              <Sk w={index === 2 ? '58%' : '72%'} h={13} style={{ marginTop: 5 }} />
              <Sk w={104} h={10} style={{ marginTop: 8 }} />
            </div>
          </div>
        ))}
      </div>
    </HomeLoading>
  );
}

export function SidebarSkeleton() {
  return (
    <HomeLoading label="Loading top stories…" className={`${styles.panel} ${styles.newsPanel}`}>
      <div className={styles.sidebarHeading}>
        <Sk w={136} h={26} />
        <Sk w={62} h={12} />
      </div>
      <ol className={`${styles.topStories} ${styles.skStories}`}>
        {[0, 1, 2, 3].map(index => (
          <li key={index} className={styles.skStoryItem}>
            <div className={styles.skStoryBody}>
              <Sk w="94%" h={13} />
              <Sk w="70%" h={13} style={{ marginTop: 5 }} />
              <Sk w={112} h={10} style={{ marginTop: 9 }} />
            </div>
          </li>
        ))}
      </ol>
    </HomeLoading>
  );
}

export function BannerAdSkeleton() {
  return (
    <HomeLoading label="Loading sponsored banner…" className={styles.bannerAd}>
      <div className={styles.bannerLink}>
        <div className={styles.bannerCopy}>
          <Sk w={82} h={20} />
          <Sk w="68%" h={26} style={{ marginTop: 10 }} />
          <Sk w="42%" h={11} style={{ marginTop: 10 }} />
        </div>
        <span className={styles.bannerIcon}>
          <Sk w={24} h={24} />
        </span>
      </div>
    </HomeLoading>
  );
}

function SectionNewsSkeleton({ label }: { label: string }) {
  return (
    <HomeLoading label={label} className={`${styles.panel} ${styles.newsPanel}`}>
      <div className={styles.sidebarHeading}>
        <Sk w={132} h={26} />
        <Sk w={70} h={12} />
      </div>
      <ul className={styles.nationalList}>
        {[0, 1, 2, 3].map(index => (
          <li key={index} className={styles.skStoryItem}>
            <div className={styles.skStoryBody}>
              <Sk w="94%" h={13} />
              <Sk w={index === 2 ? '62%' : '76%'} h={13} style={{ marginTop: 5 }} />
              <Sk w={108} h={10} style={{ marginTop: 9 }} />
            </div>
          </li>
        ))}
      </ul>
    </HomeLoading>
  );
}

export function NationalNewsSkeleton() {
  return <SectionNewsSkeleton label="Loading national news…" />;
}

export function NorthEastNewsSkeleton() {
  return <SectionNewsSkeleton label="Loading North East news…" />;
}

export function JobAlertsSkeleton() {
  return (
    <HomeLoading label="Loading job alerts…" className={`${styles.panel} ${styles.alerts}`}>
      <div className={styles.alertBadge}>
        <Sk w={15} h={15} />
        <Sk w={92} h={11} />
      </div>
      <ul className={styles.alertList}>
        {[0, 1, 2, 3].map(index => (
          <li key={index} className={styles.skAlertItem}>
            <Sk w={index === 1 ? '74%' : index === 3 ? '62%' : '88%'} h={14} />
            <Sk w={index % 2 ? '44%' : '56%'} h={11} style={{ marginTop: 5 }} />
          </li>
        ))}
      </ul>
      <Sk w="100%" h={38} className={styles.skAlertButton} />
    </HomeLoading>
  );
}

export function JobsSkeleton() {
  return (
    <HomeLoading label="Loading jobs…" className={styles.skJobs}>
      <div className={styles.portalHeading}>
        <Sk w={164} h={24} />
        <Sk w={64} h={12} />
      </div>
      <div className={`${styles.tabs} ${styles.skTabs}`}>
        {[42, 64, 66, 60, 72, 124].map((width, index) => (
          <span key={index} className={styles.tabSkeleton}><Sk w={width} h={13} /></span>
        ))}
      </div>
      <div className={styles.jobCards}>
        {[0, 1, 2, 3].map(index => (
          <div key={index} className={`${styles.jobCard} ${styles.skJobCard}`}>
            <span className={styles.jobIcon}><Sk w={18} h={18} /></span>
            <div className={styles.skJobTitle}>
              <Sk w="92%" h={13} />
              <Sk w="78%" h={13} style={{ marginTop: 5 }} />
              {index > 1 && <Sk w="52%" h={13} style={{ marginTop: 5 }} />}
            </div>
            <p className={styles.skJobOrg}><Sk w="54%" h={11} /></p>
            <div className={styles.jobFacts}><span><Sk w={96} h={11} /></span></div>
          </div>
        ))}
      </div>
      <p className={styles.portalNote}><Sk w={116} h={12} style={{ display: 'inline-block' }} /></p>
    </HomeLoading>
  );
}

export function CategoriesSkeleton() {
  return (
    <HomeLoading label="Loading recruitment categories…" className={styles.skCategories}>
      <div className={styles.categoriesSkHead}>
        <Sk w={260} h={28} />
        <Sk w={122} h={12} />
      </div>
      <div className={styles.categoriesSkGrid}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map(index => (
          <div key={index} className={styles.skCategoryCard}>
            <Sk w={19} h={19} />
            <div className={styles.skCategoryBody}>
              <Sk w={index % 3 === 1 ? '66%' : '78%'} h={14} />
              <Sk w="92%" h={10} style={{ marginTop: 7 }} />
              <Sk w="68%" h={10} style={{ marginTop: 4 }} />
              <Sk w={index > 4 ? 50 : 58} h={9} style={{ marginTop: 9 }} />
            </div>
          </div>
        ))}
      </div>
    </HomeLoading>
  );
}

export function DeadlinesSkeleton() {
  return (
    <HomeLoading label="Loading upcoming deadlines…" className={styles.deadlines}>
      <div className={styles.sectionTitle}>
        <Sk w={218} h={28} />
        <Sk w={62} h={12} />
      </div>
      <ul className={`${styles.rows} ${styles.deadlineRows}`}>
        {[0, 1, 2, 3].map(index => (
          <li key={index} className={styles.skDeadlineRow}>
            <span className={styles.skDeadlineDate}>
              <Sk w={26} h={20} />
              <Sk w={24} h={9} style={{ marginTop: 4 }} />
            </span>
            <div className={styles.skDeadlineBody}>
              <Sk w={index % 2 ? '84%' : '92%'} h={15} />
              <Sk w={index % 2 ? '68%' : '76%'} h={14} style={{ marginTop: 4 }} />
              <Sk w="52%" h={11} style={{ marginTop: 6 }} />
            </div>
          </li>
        ))}
      </ul>
      <div className={styles.deadlineLinks}>
        <span className={styles.skChip}><Sk w={86} h={10} /></span>
        <span className={styles.skChip}><Sk w={66} h={10} /></span>
        <span className={styles.skChip}><Sk w={86} h={10} /></span>
      </div>
    </HomeLoading>
  );
}

export function ResourceSkeleton({ label }: { label: string }) {
  return (
    <HomeLoading label={label} className={styles.skResource}>
      <div className={styles.sectionTitle}>
        <Sk w={180} h={28} />
        <Sk w={52} h={12} />
      </div>
      <div className={styles.rows}>
        {[0, 1].map(index => (
          <div key={index} className={styles.skResourceRow}>
            <Sk w={index ? '54%' : '66%'} h={16} />
            <Sk w="82%" h={12} style={{ marginTop: 9 }} />
          </div>
        ))}
      </div>
    </HomeLoading>
  );
}

export function DistrictsSkeleton() {
  return (
    <HomeLoading label="Loading districts…" className={styles.skDistricts}>
      <div className={styles.sectionTitle}>
        <Sk w={246} h={28} />
        <Sk w={58} h={12} />
      </div>
      <div className={styles.districtsSkGrid}>
        <div className={styles.districtsSkMap}>
          <div className={styles.mapControlsSk}>
            <Sk w={180} h={34} className={styles.mapSearchSk} />
            <Sk w={34} h={34} />
            <Sk w={34} h={34} />
            <Sk w={68} h={34} />
          </div>
          <div className={styles.mapViewportSk}>
            <Sk w={150} h={286} className={styles.mapShapeSk} />
          </div>
          <div className={styles.mapLegendSk}>
            <span><Sk w={12} h={12} /><Sk w={40} h={10} /></span>
            <span><Sk w={12} h={12} /><Sk w={48} h={10} /></span>
            <span><Sk w={188} h={10} /></span>
          </div>
        </div>
        <div className={styles.districtsSkList}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map(index => (
            <div key={index} className={styles.skDistrictRow}>
              <div>
                <Sk w={index % 3 === 1 ? 108 : index % 3 === 2 ? 86 : 102} h={16} />
                <Sk w={index % 2 ? 78 : 64} h={11} style={{ marginTop: 7 }} />
              </div>
              <Sk w={70} h={11} />
            </div>
          ))}
        </div>
      </div>
    </HomeLoading>
  );
}

export function WeatherInfoSkeleton({ bn = false }: { bn?: boolean }) {
  return (
    <HomeLoading label={bn ? 'আজকের আবহাওয়া লোড হচ্ছে…' : 'Loading today’s weather…'} className={styles.filmWeather}>
      <Sk w={112} h={10} />
      <div className={styles.skWeatherRow}>
        <Sk w={58} h={11} />
        <Sk w={112} h={13} />
      </div>
      <div className={styles.skWeatherRow}>
        <Sk w={86} h={11} />
        <Sk w={48} h={21} />
      </div>
      <Sk w={118} h={9} style={{ marginTop: 8 }} />
    </HomeLoading>
  );
}

export function HeroSkeleton() {
  return (
    <div className={`${styles.discover} ${styles.skHero}`} aria-hidden="true">
      <div className={styles.discoverTop}>
        <Sk w={124} h={11} />
        <Sk w={112} h={10} />
      </div>
      <div className={styles.discoverGrid}>
        <div className={styles.discoverCopy}>
          <Sk w="86%" h={44} />
          <Sk w="70%" h={44} style={{ marginTop: 6 }} />
          <Sk w="94%" h={13} style={{ marginTop: 22 }} />
          <Sk w="78%" h={13} style={{ marginTop: 8 }} />
          <Sk w={162} h={38} style={{ marginTop: 22 }} />
        </div>
        <div className={styles.filmWeather}>
          <Sk w={112} h={10} />
          {[0, 1].map(index => (
            <div key={index} className={styles.skWeatherRow}>
              <Sk w={index ? 86 : 58} h={11} />
              <Sk w={index ? 48 : 112} h={index ? 21 : 13} />
            </div>
          ))}
          <Sk w={118} h={9} style={{ marginTop: 8 }} />
        </div>
        <div className={`${styles.film} ${styles.skHeroFilm}`}><Sk w="100%" h="100%" /></div>
      </div>
      <div className={styles.liveStrip}>
        <span className={styles.liveHeading}><Sk w={15} h={15} /><Sk w={78} h={10} /></span>
        <ul className={styles.liveItems}><li><Sk w={210} h={14} /></li></ul>
        <span className={styles.liveSchedule}><Sk w={84} h={11} /></span>
      </div>
    </div>
  );
}

export function HomePageSkeleton() {
  return (
    <div className={styles.canvas}>
      <div className={`container-x ${styles.home}`}>
        <div className={styles.portalGrid}>
          <div className={styles.portalCenter}>
            <LeadStorySkeleton />
            <LatestReportsSkeleton />
            <div className={`${styles.panel} ${styles.jobColumn}`}>
              <JobsSkeleton />
              <div className={`${styles.trendingRow} flex flex-wrap items-center gap-2`}>
                <Sk w={86} h={12} />
                {[52, 74, 112, 62, 66, 82, 56, 134].map((width, index) => <Sk key={index} w={width} h={26} />)}
              </div>
            </div>
          </div>
          <aside className={styles.portalLeft}><SidebarSkeleton /></aside>
          <aside className={styles.portalRight}>
            <div className={styles.panel} aria-hidden="true">
              <Sk w={116} h={10} />
              <Sk w="68%" h={22} style={{ marginTop: 9 }} />
              <Sk w="100%" h={220} style={{ marginTop: 14 }} />
              <Sk w="86%" h={13} style={{ marginTop: 14 }} />
              <Sk w="66%" h={13} style={{ marginTop: 7 }} />
              <Sk w="52%" h={12} style={{ marginTop: 14 }} />
            </div>
            <div className={styles.alertSlot}><JobAlertsSkeleton /></div>
          </aside>
        </div>
        <HeroSkeleton />
        <CategoriesSkeleton />
        <div className={`${styles.panel} ${styles.deadlinePanel}`}><DeadlinesSkeleton /></div>
        <div className={styles.resourcesGrid}>
          <div className={`${styles.panel} ${styles.resourcePanel}`}><ResourceSkeleton label="Loading education…" /></div>
          <div className={`${styles.panel} ${styles.resourcePanel}`}><ResourceSkeleton label="Loading schemes…" /></div>
        </div>
        <div className={styles.districtsWrap}><DistrictsSkeleton /></div>
        <div className={styles.newsletter} aria-hidden="true">
          <div><Sk w={180} h={28} /><Sk w={320} h={12} style={{ marginTop: 12 }} /></div>
          <Sk w={158} h={38} />
        </div>
      </div>
    </div>
  );
}

export function HomeSectionSkeleton({ section, label }: { section: string; label?: string }) {
  const text = label || 'Loading content…';
  switch (section) {
    case 'job-categories': return <CategoriesSkeleton />;
    case 'jobs': return <JobsSkeleton />;
    case 'job-alerts': return <JobAlertsSkeleton />;
    case 'deadlines': return <DeadlinesSkeleton />;
    case 'education':
    case 'schemes': return <ResourceSkeleton label={text} />;
    case 'districts': return <DistrictsSkeleton />;
    default: return <div role="status" aria-live="polite" aria-busy="true" className={styles.skFallback}>{text}</div>;
  }
}
