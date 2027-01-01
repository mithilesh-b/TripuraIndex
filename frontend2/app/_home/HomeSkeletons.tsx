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

function WeatherSkeletonVisual() {
  return (
    <>
      <div className={styles.filmWeatherList}>
        <div className={`${styles.filmWeatherRow} ${styles.skWeatherRow}`}>
          <Sk w={58} h={11} />
          <Sk w={112} h={13} />
        </div>
        <div className={`${styles.filmWeatherRow} ${styles.skWeatherRow}`}>
          <Sk w={86} h={11} />
          <Sk w={48} h={13} />
        </div>
      </div>
      <span className={styles.skWeatherSource}><Sk w={118} h={10} /></span>
    </>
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
    <HomeLoading label="Loading the lead story…" className={`${styles.panel} ${styles.leadCarousel} ${styles.skLeadCarousel}`}>
      <article className={`${styles.leadSlide} ${styles.leadPanel}`}>
        <div className={styles.leadMedia}>
          <div className={styles.skLeadPhoto}><Sk w="100%" h="100%" /></div>
          <span className={styles.skLeadCaption}><Sk w={128} h={10} /></span>
        </div>
        <div className={`${styles.leadCopy} ${styles.skLead}`}>
          <Sk w={104} h={11} className={styles.skKicker} />
          <div className={styles.skLeadHeadline}>
            <span className={styles.skLeadLine}><Sk w="94%" h={16} /></span>
            <span className={styles.skLeadLine}><Sk w="86%" h={16} /></span>
            <span className={`${styles.skLeadLine} ${styles.skLeadLineMid}`}><Sk w="90%" h={16} /></span>
            <span className={`${styles.skLeadLine} ${styles.skLeadLineSmall}`}><Sk w="62%" h={16} /></span>
          </div>
          <div className={`${styles.meta} ${styles.leadByline}`}>
            <span className={styles.skBylineItem}><Sk w={120} h={11} /></span>
            <span className={styles.skBylineItem}><Sk w={112} h={11} /></span>
            <span className={styles.skBylineItem}><Sk w={96} h={11} /></span>
          </div>
        </div>
      </article>
      <div className={styles.leadControls}>
        <div className={styles.leadDots}>
          <Sk w={18} h={4} />
          <Sk w={18} h={4} />
          <Sk w={18} h={4} />
        </div>
        <div className={styles.leadNav}>
          <Sk w={32} h={32} />
          <Sk w={32} h={32} />
        </div>
      </div>
    </HomeLoading>
  );
}

export function LatestReportsSkeleton() {
  return (
    <HomeLoading label="Loading more news…" className={`${styles.panel} ${styles.latestReports}`}>
      <div className={styles.sidebarHeading}>
        <Sk w={142} className={styles.skLatestHeading} />
        <Sk w={58} h={12} />
      </div>
      <div className={styles.reportList}>
        {[0, 1, 2].map(index => (
          <div key={index} className={`${styles.reportCard} ${styles.skReportCard}`}>
            <div className={styles.skReportMedia}>
              <div className={styles.skReportFrame}><Sk w="100%" h="100%" /></div>
              <div className={styles.skReportCaption}>
                <span className={styles.skReportCaptionLine}><Sk w="86%" h={8} /></span>
                <span className={styles.skReportCaptionLine}><Sk w="62%" h={8} /></span>
              </div>
            </div>
            <div className={styles.skStoryBody}>
              <span className={styles.skReportKicker}><Sk w={index === 2 ? '28%' : '34%'} h={10} /></span>
              <div className={styles.skReportHeadline}>
                <span className={styles.skReportHeadlineLine}><Sk w={index === 1 ? '82%' : '94%'} h={13} /></span>
                <span className={styles.skReportHeadlineLine}><Sk w={index === 2 ? '58%' : '72%'} h={13} /></span>
              </div>
              <span className={styles.skReportMeta}><Sk w={104} h={10} /></span>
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
        <Sk w={136} h={23} />
        <Sk w={62} h={12} />
      </div>
      <ol className={`${styles.topStories} ${styles.skStories}`}>
        {Array.from({ length: 8 }, (_, index) => (
          <li key={index} className={styles.skStoryItem}>
            <div className={styles.skStoryBody}>
              <span className={styles.skStoryLine}><Sk w="94%" h={13} /></span>
              <span className={styles.skStoryLine}><Sk w="78%" h={13} /></span>
              {index === 0 && <span className={styles.skStoryLine}><Sk w="56%" h={13} /></span>}
              <span className={styles.skStoryMeta}><Sk w={112} h={10} /></span>
            </div>
          </li>
        ))}
      </ol>
    </HomeLoading>
  );
}

export function SidebarEventsSkeleton({ bn = false }: { bn?: boolean }) {
  return (
    <HomeLoading label={bn ? 'ইভেন্ট ও উৎসব লোড হচ্ছে…' : 'Loading events & festivals…'} className={`${styles.panel} ${styles.eventsPanel}`}>
      <div className={styles.alertBadge}>
        <Sk w={15} h={15} />
        <Sk w={112} h={11} />
      </div>
      <div className={styles.skEventNow}>
        <span className={styles.skEventStatus}><Sk w={92} h={10} /></span>
        <span className={styles.skEventTitleLine}><Sk w="82%" h={18} /></span>
        <span className={styles.skEventDatesLine}><Sk w="55%" h={11} /></span>
        <div className={styles.eventNext}>
          <span className={styles.skEventNextLabel}><Sk w={116} h={10} /></span>
          <span className={styles.skEventNextStrong}><Sk w="86%" h={13} /></span>
          <span className={styles.skEventNextSmall}><Sk w={96} h={11} /></span>
        </div>
      </div>
      <div className={styles.skEventList}>
        {[0, 1, 2].map(index => (
          <div key={index} className={styles.skEventItem}>
            <span className={styles.skEventMetaRow}>
              <Sk w={72} h={9} />
              <Sk w={50} h={9} />
            </span>
            <span className={styles.skEventTitleLine}><Sk w="86%" h={13} /></span>
            <span className={styles.skEventMetaLine}><Sk w={index === 2 ? '64%' : '58%'} h={10} /></span>
          </div>
        ))}
      </div>
      <Sk w="100%" h={38} className={styles.skEventAction} />
    </HomeLoading>
  );
}

function SponsorSkeleton({ square = false }: { square?: boolean }) {
  return (
    <HomeLoading
      label={square ? 'Loading square advertisements…' : 'Loading advertisements…'}
      className={`${styles.sponsors}${square ? ` ${styles.sponsorsSquare}` : ''}`}
    >
      {!square && (
        <div className={styles.sponsorsHead}>
          <div className={styles.sponsorsHeadCopy}>
            <span className={styles.skSponsorEyebrow}><Sk w={92} h={11} /></span>
            <span className={styles.skSponsorTitle}><Sk w={148} h={18} /></span>
          </div>
          <span className={`${styles.sponsorsCta} ${styles.skSponsorCta}`}><Sk w={86} h={14} /></span>
        </div>
      )}
      <div className={styles.sponsorViewport}>
        <div className={styles.sponsorCard}>
          <div className={styles.sponsorMedia}><Sk w="100%" h="100%" /></div>
          <div className={styles.sponsorBody}>
            <div className={styles.sponsorFoot}>
              <span className={styles.skSponsorFootItem}><Sk w={88} h={11} /></span>
              <span className={styles.skSponsorFootItem}><Sk w={78} h={11} /></span>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.sponsorsFooter}>
        <div className={styles.sponsorDots}>
          <Sk w={18} h={4} />
          <Sk w={18} h={4} />
          <Sk w={18} h={4} />
        </div>
      </div>
    </HomeLoading>
  );
}

export function BannerAdSkeleton() {
  return (
    <HomeLoading label="Loading sponsored banner…" className={styles.bannerAd}>
      <div className={styles.bannerLink}>
        <div className={styles.bannerCopy}>
          <span className={`${styles.sponsorBadge} ${styles.sponsorBadgeInline}`}>
            <Sk w={78} h={12} />
          </span>
          <Sk w="68%" className={styles.skBannerTitle} />
          <Sk w="42%" className={styles.skBannerMeta} />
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
        <Sk w={132} h={23} />
        <Sk w={70} h={12} />
      </div>
      <ul className={styles.nationalList}>
        {Array.from({ length: 8 }, (_, index) => (
          <li key={index} className={styles.skStoryItem}>
            <div className={styles.skStoryBody}>
              <span className={styles.skStoryLine}><Sk w="94%" h={13} /></span>
              <span className={styles.skStoryLine}><Sk w="78%" h={13} /></span>
              {index === 0 && <span className={styles.skStoryLine}><Sk w="56%" h={13} /></span>}
              <span className={styles.skStoryMeta}><Sk w={108} h={10} /></span>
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
      <div className={`${styles.alertList} ${styles.skAlertList}`}>
        {[0, 1].map(index => (
          <div key={index} className={styles.skAlertRow}>
            <span className={styles.skAlertTitleLine}><Sk w={index ? '74%' : '88%'} h={13} /></span>
            <span className={styles.skAlertMetaLine}><Sk w={index ? '44%' : '56%'} h={10} /></span>
          </div>
        ))}
      </div>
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
              <Sk w={index === 1 ? '82%' : '92%'} h={13} />
            </div>
            <p className={styles.skJobOrg}><Sk w="54%" h={11} /></p>
            <div className={styles.jobFacts}><span><Sk w={96} h={11} /></span></div>
          </div>
        ))}
      </div>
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
        <span className={styles.skChip}><Sk w={104} h={10} /></span>
        <span className={styles.skChip}><Sk w={84} h={10} /></span>
        <span className={styles.skChip}><Sk w={104} h={10} /></span>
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
      <WeatherSkeletonVisual />
    </HomeLoading>
  );
}

export function HeroSkeleton() {
  return (
    <div className={`${styles.discover} ${styles.skHero}`} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading Discover Tripura…</span>
      <div aria-hidden="true" className={styles.skContents}>
        <div className={styles.discoverTop}>
          <Sk w={124} h={11} />
          <Sk w={112} h={10} />
        </div>
        <div className={styles.discoverGrid}>
          <div className={styles.discoverCopy}>
            <span className={styles.skHeroTitle}><Sk w={236} /></span>
            <div className={styles.skHeroIntro}>
              <span className={styles.skHeroIntroLine}><Sk w={300} h={12} /></span>
              <span className={styles.skHeroIntroLine}><Sk w={250} h={12} /></span>
              <span className={`${styles.skHeroIntroLine} ${styles.skHeroIntroLineMobile}`}><Sk w={180} h={12} /></span>
            </div>
            <span className={styles.skHeroLink}><Sk w={193} h={40} /></span>
          </div>
          <div className={styles.filmWeather}>
            <WeatherSkeletonVisual />
          </div>
          <div className={`${styles.film} ${styles.skHeroFilm}`}><Sk w="100%" h="100%" /></div>
        </div>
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
            <HeroSkeleton />
            <LeadStorySkeleton />
            <LatestReportsSkeleton />
            <BannerAdSkeleton />
            <div className={`${styles.panel} ${styles.jobColumn}`}>
              <JobsSkeleton />
            </div>
          </div>
          <aside className={styles.portalLeft} aria-hidden="true">
            <SidebarSkeleton />
            <NorthEastNewsSkeleton />
            <NationalNewsSkeleton />
          </aside>
          <aside className={styles.portalRight} aria-hidden="true">
            <div className={styles.advertiseStack}>
              <SponsorSkeleton />
              <SponsorSkeleton square />
            </div>
            <div className={styles.alertSlot}><JobAlertsSkeleton /></div>
            <SidebarEventsSkeleton />
          </aside>
        </div>
        <div className={styles.categoriesWrap}><CategoriesSkeleton /></div>
        <div className={`${styles.panel} ${styles.deadlinePanel}`}><DeadlinesSkeleton /></div>
        <div className={styles.resourcesGrid}>
          <div className={`${styles.panel} ${styles.resourcePanel}`}><ResourceSkeleton label="Loading education…" /></div>
          <div className={`${styles.panel} ${styles.resourcePanel}`}><ResourceSkeleton label="Loading schemes…" /></div>
        </div>
        <div className={styles.districtsWrap}><DistrictsSkeleton /></div>
        <div className={styles.newsletter} aria-hidden="true">
          <div className={styles.skNewsletterCopy}>
            <span className={styles.skNewsletterTitle}><Sk w={220} /></span>
            <div className={styles.skNewsletterText}>
              <span className={styles.skNewsletterTextLine}><Sk w={300} h={12} /></span>
              <span className={`${styles.skNewsletterTextLine} ${styles.skNewsletterTextLineMobile}`}><Sk w={220} h={12} /></span>
            </div>
          </div>
          <Sk w={187} h={43} />
        </div>
        <div className={styles.skPhotoNote} aria-hidden="true">
          <span className={styles.skPhotoNoteLine}><Sk h={10} className={styles.skPhotoNoteBar1} /></span>
          <span className={`${styles.skPhotoNoteLine} ${styles.skPhotoNoteLineMobile}`}><Sk h={10} className={styles.skPhotoNoteBar2} /></span>
          <span className={`${styles.skPhotoNoteLine} ${styles.skPhotoNoteLineMobile}`}><Sk h={10} className={styles.skPhotoNoteBar3} /></span>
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
    case 'ads': return <SponsorSkeleton />;
    case 'ads-square': return <SponsorSkeleton square />;
    case 'deadlines': return <DeadlinesSkeleton />;
    case 'education':
    case 'schemes': return <ResourceSkeleton label={text} />;
    case 'districts': return <DistrictsSkeleton />;
    default: return <div role="status" aria-live="polite" aria-busy="true" className={styles.skFallback}>{text}</div>;
  }
}
