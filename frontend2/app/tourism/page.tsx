import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import ArrowDown01Icon from '@hugeicons/core-free-icons/ArrowDown01Icon';
import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import Location01Icon from '@hugeicons/core-free-icons/Location01Icon';
import { Crumb, JsonLd } from '@/components/Cards';
import ContentRefresh from '@/components/ContentRefresh';
import Icon from '@/components/Icon';
import LiveIndicator from '@/components/LiveIndicator';
import { api, siteUrl } from '@/lib/api';
import { breadcrumbs, organizationId, pageMetadata, websiteId, type SearchParams } from '@/lib/seo';
import { eventDateLabel, festivalState, indiaToday, isEventLive, isListedFestivalStop, upcomingEvents } from '@/lib/tripura-events';
import {
  featuredPlaces, festivalEnd, festivalReviewedOn, festivalStart,
  festivalStops, organizerChannel, tourismDirectory,
} from '@/lib/tripura-tourism';
import styles from './tourism.module.css';

export const dynamic = 'force-dynamic';
const languages = { en: '/tourism', bn: '/tourism?lang=bn', 'x-default': '/tourism' };
type Props = { searchParams?: SearchParams };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const bn = searchParams?.lang === 'bn';
  const result = pageMetadata(bn ? languages.bn : languages.en,
    bn ? 'ত্রিপুরা পর্যটন ও অনুষ্ঠান' : 'Tripura Tourism, Places to Visit and Events',
    bn ? 'ত্রিপুরার রাজপ্রাসাদ, পাহাড়, মন্দির ও হ্রদ ঘুরে দেখুন। সরকারি ভ্রমণ তথ্য ও ঘোষিত অনুষ্ঠানের সময়সূচি খুঁজুন।'
      : 'Explore Tripura’s palaces, hills, temples and lakes, with photos, official visitor information and announced event dates.');
  return {
    ...result,
    openGraph: { ...result.openGraph, locale: bn ? 'bn_IN' : 'en_IN' },
    alternates: { ...result.alternates, languages },
  };
}

type DirectoryItem = { id: string; title: string; source_url: string };
type NewsItem = { id: string; slug: string; title: string; title_bn?: string; publisher?: string; published_at?: string };

function isDirectoryLink(url: string) {
  return /^https:\/\/ttdcl\.tripura\.cloud\/single-tour\.php\?id=[1-9][0-9]*$/.test(url);
}

function Photo({ place, hero = false }: { place: typeof featuredPlaces[number]; hero?: boolean }) {
  const { photo } = place;
  return (
    <figure className={`${styles.photo} ${hero ? styles.photoHero : styles.photoCard}`}>
      <div className={styles.photoFrame}>
        <Image
          src={photo.src} alt={photo.alt} fill priority={hero}
          sizes={hero ? '(min-width: 1280px) 460px, (min-width: 640px) 50vw, 100vw' : '(min-width: 1280px) 380px, (min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw'}
          className={place.slug === 'tripura-sundari' ? 'object-[center_35%]' : ''}
        />
      </div>
      <figcaption className={styles.photoCaption}>
        <a href={photo.source}>{photo.author}</a>
        {' · '}
        <a href={photo.licenseUrl}>{photo.license}</a>
      </figcaption>
    </figure>
  );
}

function Festival({ bn, updates }: { bn: boolean; updates: NewsItem[] }) {
  const today = indiaToday();
  const { upcoming, past, underway } = festivalState(today);
  const localDate = (date: string) => eventDateLabel(date, bn);
  const first = upcoming[0];

  function stops(list: typeof festivalStops) {
    return <ol className={styles.stopList}>{list.map(stop => (
      <li key={stop.date}>
        <div className={styles.stopHead}>
          <time className={styles.stopDate} dateTime={stop.date}>{localDate(stop.date)}</time>
          <a href={stop.source} className={styles.stopSource}>
            {bn ? 'সূত্র' : 'Source'}<Icon icon={ArrowUpRight01Icon} size={12} />
            <span className="sr-only"> {bn ? stop.locationBn : stop.location}</span>
          </a>
        </div>
        <h4 className={styles.stopLocation}>{bn ? stop.locationBn : stop.location}</h4>
        {(stop.area || stop.venue || stop.time) && <p className={styles.stopMeta}>
          {[bn ? stop.areaBn : stop.area, bn ? stop.venueBn : stop.venue, bn ? stop.timeBn : stop.time].filter(Boolean).join(' · ')}
        </p>}
        <p className={styles.stopPerformer}>{bn ? stop.performerBn : stop.performer}</p>
      </li>
    ))}</ol>;
  }

  return (
    <section id="promo-fest" aria-labelledby="festival-title" className={styles.festival}>
      <h3 id="festival-title" className={styles.festivalTitle}>{bn ? 'ইউনিটি প্রোমো ফেস্ট ২০২৬–২৭' : 'Unity Promo Fest 2026–27'}</h3>
      <p className={styles.festivalDates}>
        {localDate(festivalStart)} – {localDate(festivalEnd)}
      </p>
      {underway && <p className={styles.festivalLive}><LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />{bn ? 'উৎসব চলছে' : 'Festival underway'}</p>}
      {first && (
        <div className={styles.nextStop}>
          <p className={styles.nextLabel}>
            {first.date === today ? (bn ? 'আজকের ঘোষিত অনুষ্ঠান' : 'Announced for today') : (bn ? 'পরবর্তী ঘোষিত অনুষ্ঠান' : 'Next announced stop')}
          </p>
          <p className={styles.nextTitle}>
            {bn ? first.locationBn : first.location} · {localDate(first.date)}
          </p>
          <p className={styles.nextPerformer}>{bn ? first.performerBn : first.performer}</p>
        </div>
      )}
      {upcoming.length > 0 && <div className={styles.festivalGroup}>
        <p className={styles.groupLabel}>{bn ? 'আসন্ন ঘোষিত অনুষ্ঠান' : 'Upcoming announced dates'}</p>
        {stops(upcoming)}
      </div>}
      {past.length > 0 && <details className={styles.earlier}>
        <summary>{bn ? 'আগের তারিখ' : 'Earlier dates'} ({past.length})</summary>
        {stops(past)}
      </details>}
      <div className={styles.festivalFoot}>
        <p>{bn ? 'টিকিট ও প্রবেশের তথ্য নিশ্চিত নয়। যাত্রার আগে আয়োজকের কাছ থেকে স্থান ও সময় জেনে নিন।' : 'Ticketing and admission are unverified. Check the latest venue and time with the organiser before travelling.'}</p>
        <span>{bn ? 'তথ্য যাচাই' : 'Schedule checked'} · <time dateTime={festivalReviewedOn}>{localDate(festivalReviewedOn)}</time></span>
        <a href={organizerChannel} className={styles.footLink}>
          {bn ? 'পর্যটন দপ্তরের ঘোষণা' : 'Tripura Tourism announcements'}<Icon icon={ArrowUpRight01Icon} size={13} />
        </a>
      </div>
      {updates.length > 0 && <div className={styles.coverage}>
        <h3 className={styles.coverageTitle}>{bn ? 'উৎসবে সম্পর্কিত খবর' : 'Festival coverage'}</h3>
        <ul className={styles.coverageList}>
          {updates.map(story => <li key={story.id}>
            <Link href={`/news/${story.slug}`}>{bn && story.title_bn ? story.title_bn : story.title}</Link>
            {story.publisher && <span className={styles.coveragePublisher}>{story.publisher}</span>}
          </li>)}
        </ul>
      </div>}
    </section>
  );
}

export default async function TourismPage(props: Props) {
  const searchParams = await props.searchParams;
  const bn = searchParams?.lang === 'bn';
  const path = bn ? languages.bn : languages.en;
  const [catalog, news, publicEvents] = await Promise.all([
    api('/api/tourism'),
    api('/api/news?q=Promo+Fest&limit=30'),
    api('/api/events'),
  ]);
  const featuredUrls = new Set(featuredPlaces.map(place => place.source));
  const additional = (Array.isArray(catalog?.items) ? catalog.items as DirectoryItem[] : [])
    .filter(spot => isDirectoryLink(spot.source_url) && !featuredUrls.has(spot.source_url));
  const updates = (Array.isArray(news?.items) ? news.items as NewsItem[] : [])
    .filter(story => story.published_at && story.published_at >= '2026-12-04' && story.published_at < '2027-02-01')
    .slice(0, 4);
  const [hero, ...destinations] = featuredPlaces;
  const today = indiaToday();
  const events = upcomingEvents(publicEvents, today).filter(event => !isListedFestivalStop(event));
  const eventTime = new Intl.DateTimeFormat(bn ? 'bn-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit',
  });

  return (
    <div lang={bn ? 'bn' : 'en'} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <ContentRefresh />
        <JsonLd data={{
          '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${siteUrl}${path}#webpage`,
          name: bn ? 'ত্রিপুরা পর্যটন, দর্শনীয় স্থান ও অনুষ্ঠান' : 'Tripura Tourism, Places to Visit and Events',
          description: bn
            ? 'ত্রিপুরার প্রাসাদ, পাহাড়, মন্দির, হ্রদ, সরকারি পর্যটন তথ্য ও ঘোষিত অনুষ্ঠানের তারিখ।'
            : 'Explore Tripura palaces, hills, temples and lakes with photos, official visitor information and announced event dates.',
          url: `${siteUrl}${path}`, inLanguage: bn ? 'bn-IN' : 'en-IN',
          isPartOf: { '@id': websiteId }, publisher: { '@id': organizationId },
        }} />
        <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: bn ? 'পর্যটন' : 'Tourism', path }])} />
        <JsonLd data={{
          '@context': 'https://schema.org', '@type': 'ItemList', name: bn ? 'দর্শনীয় স্থান' : 'Places to visit in Tripura',
          itemListElement: featuredPlaces.map((place, index) => ({
            '@type': 'ListItem', position: index + 1,
            item: {
              '@type': 'TouristAttraction', name: bn ? place.titleBn : place.title,
              description: bn ? place.descriptionBn : place.description,
              url: `${siteUrl}${path}#${place.slug}`, sameAs: place.source,
              image: new URL(place.photo.src, siteUrl).href,
              containedInPlace: { '@type': 'AdministrativeArea', name: bn ? place.areaBn : place.area, url: `${siteUrl}/districts/${place.district}` },
            },
          })),
        }} />
        <div className={styles.crumb}>
          <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'পর্যটন' : 'Tourism' }]} />
        </div>
        <div className={styles.layout}>
          <header id={hero.slug} className={styles.hero}>
            <div className={styles.heroCopy}>
              <span className={styles.kicker}>{bn ? 'পর্যটন ও উৎসব' : 'Travel & festivals'}</span>
              <h1 className={styles.title}>{bn ? 'ত্রিপুরা ঘুরে দেখুন' : 'Explore Tripura'}</h1>
              <p className={styles.lead}>
                {bn ? 'ত্রিপুরার রাজপ্রাসাদ, পাহাড়, হ্রদ ও মন্দির দেখুন। ভ্রমণের সঙ্গে মিলিয়ে ইউনিটি প্রোমো ফেস্টের তারিখ জেনে নিন।' : 'Explore royal palaces, hill villages, lakes and temples across Tripura. Find announced Unity Promo Fest dates to plan your visit.'}
              </p>
              <div className={styles.heroActions}>
                <a href="#places" className={styles.primaryLink}>{bn ? 'দর্শনীয় স্থান' : 'Places to visit'}<Icon icon={ArrowDown01Icon} size={15} /></a>
                <a href="#tourism-events" className={styles.textLink}>
                  {bn ? 'অনুষ্ঠান দেখুন' : 'See events'}<Icon icon={ArrowDown01Icon} size={14} />
                </a>
              </div>
              <div className={styles.heroPlace}>
                <h2>{bn ? hero.titleBn : hero.title}</h2>
                <p className={styles.metaRow}>
                  <Icon icon={Location01Icon} size={14} />{bn ? hero.areaBn : hero.area}
                </p>
                <p className={styles.heroDescription}>{bn ? hero.descriptionBn : hero.description}</p>
                <a href={hero.source} className={styles.heroSource}>
                  {bn ? 'সরকারি ভ্রমণ তথ্য' : 'Official visitor information'}<Icon icon={ArrowUpRight01Icon} size={13} />
                </a>
              </div>
            </div>
            <Photo place={hero} hero />
          </header>

          <aside id="tourism-events" aria-labelledby="tourism-events-title" className={styles.events}>
            <h2 id="tourism-events-title" className={styles.eventsTitle}>
              <Icon icon={Calendar03Icon} size={18} />
              {bn ? 'এখন ও আসন্ন অনুষ্ঠান' : 'Ongoing & upcoming events'}
            </h2>
            <Festival bn={bn} updates={updates} />
            {events.length > 0 && <section aria-labelledby="other-events-title" className={styles.otherEvents}>
              <h3 id="other-events-title" className={styles.otherEventsTitle}>{bn ? 'অন্যান্য অনুষ্ঠান' : 'Other announced events'}</h3>
              <ul className={styles.otherList}>
                {events.map(event => <li key={event.id}>
                  <h4 className={styles.otherEventTitle}>{bn && event.title_bn ? event.title_bn : event.title}{isEventLive(event) && <LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />}</h4>
                  <p className={styles.otherMeta}>
                    <time dateTime={event.starts_at}>{eventDateLabel(event.date, bn)}{event.timestamp !== undefined && ` · ${eventTime.format(event.timestamp)} IST`}</time>
                    {event.venue && ` · ${event.venue}`}
                  </p>
                  {event.description && <p className={styles.otherDescription}>{event.description}</p>}
                  {event.source && <a href={event.source} className={styles.otherSource}>
                    {bn ? 'সূত্র' : 'Event source'}<Icon icon={ArrowUpRight01Icon} size={12} />
                  </a>}
                </li>)}
              </ul>
            </section>}
          </aside>

          <div className={styles.placesCol}>
            <section id="places" aria-labelledby="places-title">
              <div className={styles.sectionHead}>
                <h2 id="places-title" className={styles.sectionTitle}>{bn ? 'দর্শনীয় স্থান' : 'Places to visit'}</h2>
                <Link href="/explore-tripura" className={styles.sectionLink}>
                  {bn ? 'মানচিত্র দেখুন' : 'Explore the map'}<Icon icon={Location01Icon} size={14} />
                </Link>
              </div>
              <div className={styles.placesGrid}>
                {destinations.map(place => <article key={place.slug} id={place.slug} className={styles.placeCard}>
                  <Photo place={place} />
                  <div className={styles.placeBody}>
                    <h3 className={styles.placeTitle}>{bn ? place.titleBn : place.title}</h3>
                    <Link href={`/districts/${place.district}`} className={styles.placeArea}>
                      <Icon icon={Location01Icon} size={14} />{bn ? place.areaBn : place.area}
                    </Link>
                    <p className={styles.placeDescription}>{bn ? place.descriptionBn : place.description}</p>
                    <a href={place.source} className={styles.placeLink}>
                      {bn ? 'সরকারি ভ্রমণ তথ্য' : 'Official visitor information'}<Icon icon={ArrowUpRight01Icon} size={13} />
                    </a>
                  </div>
                </article>)}
              </div>
              <p className={styles.photoNote}>
                {bn ? 'ছবিগুলি প্রদর্শনের জন্য আকার বদলানো বা ছাঁটা হতে পারে।' : 'Photos may be resized or cropped for display and retain their listed licences.'}
              </p>
            </section>

            <section aria-labelledby="directory-title" className={styles.directory}>
              <h2 id="directory-title" className={styles.directoryTitle}>{bn ? 'আরও গন্তব্য' : 'More destinations'}</h2>
              {additional.length > 0 && <ul className={styles.directoryList}>
                {additional.map(spot => <li key={spot.id}>
                  <a href={spot.source_url}>{spot.title}<Icon icon={ArrowUpRight01Icon} size={15} /></a>
                </li>)}
              </ul>}
              <a href={tourismDirectory} className={styles.directoryLink}>
                {bn ? 'ত্রিপুরা পর্যটনের সরকারি তালিকা' : 'Official Tripura Tourism directory'}<Icon icon={ArrowUpRight01Icon} size={13} />
              </a>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
