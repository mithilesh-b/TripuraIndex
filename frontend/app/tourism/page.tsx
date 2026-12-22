import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, CalendarDays, MapPin } from 'lucide-react';
import { Crumb, JsonLd } from '@/components/Cards';
import ContentRefresh from '@/components/ContentRefresh';
import LiveIndicator from '@/components/LiveIndicator';
import { api, siteUrl } from '@/lib/api';
import { breadcrumbs, pageMetadata, type SearchParams } from '@/lib/seo';
import { eventDateLabel, festivalState, indiaToday, isEventLive, isListedFestivalStop, upcomingEvents } from '@/lib/tripura-events';
import {
  featuredPlaces, festivalEnd, festivalReviewedOn, festivalStart,
  festivalStops, organizerChannel, tourismDirectory,
} from '@/lib/tripura-tourism';

export const dynamic = 'force-dynamic';
const languages = { en: '/tourism', bn: '/tourism?lang=bn', 'x-default': '/tourism' };
type Props = { searchParams?: SearchParams };

export function generateMetadata({ searchParams }: Props): Metadata {
  const bn = searchParams?.lang === 'bn';
  const result = pageMetadata(bn ? languages.bn : languages.en,
    bn ? 'ত্রিপুরা পর্যটন ও অনুষ্ঠান' : 'Tripura Tourism, Places to Visit and Events',
    bn ? 'ত্রিপুরার রাজপ্রাসাদ, পাহাড়, মন্দির ও হ্রদ ঘুরে দেখুন। সরকারি ভ্রমণ তথ্য ও ঘোষিত অনুষ্ঠানের সময়সূচি খুঁজুন।'
      : 'Explore Tripura’s palaces, hills, temples and lakes, with photos, official visitor information and announced event dates.');
  return { ...result, alternates: { ...result.alternates, languages } };
}

type DirectoryItem = { id: string; title: string; source_url: string };
type NewsItem = { id: string; slug: string; title: string; title_bn?: string; publisher?: string; published_at?: string };

function isDirectoryLink(url: string) {
  return /^https:\/\/ttdcl\.tripura\.cloud\/single-tour\.php\?id=[1-9][0-9]*$/.test(url);
}

function Photo({ place, hero = false }: { place: typeof featuredPlaces[number]; hero?: boolean }) {
  const { photo } = place;
  return (
    <figure className={hero ? 'flex flex-col' : undefined}>
      <div className={`relative overflow-hidden bg-[var(--surface-soft)] ${hero ? 'aspect-[16/10] min-h-52 lg:aspect-auto lg:flex-1' : 'aspect-[4/3]'}`}>
        <Image
          src={photo.src} alt={photo.alt} fill priority={hero}
          sizes={hero ? '(min-width: 1280px) 460px, (min-width: 640px) 55vw, 100vw' : '(min-width: 1280px) 275px, (min-width: 1024px) 390px, (min-width: 640px) 50vw, 100vw'}
          className={`object-cover ${place.slug === 'tripura-sundari' ? 'object-[center_35%]' : ''}`}
        />
      </div>
      <figcaption className="border-t border-[var(--rule)] px-4 py-2 text-xs text-[var(--muted)]">
        <a href={photo.source} className="hover:underline">{photo.author}</a>
        {' · '}
        <a href={photo.licenseUrl} className="hover:underline">{photo.license}</a>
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
    return <ol className="divide-y divide-[var(--rule)]">{list.map(stop => (
      <li key={stop.date} className="grid gap-1.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <time className="text-xs font-semibold text-[var(--accent)]" dateTime={stop.date}>{localDate(stop.date)}</time>
          <a href={stop.source} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline">
            {bn ? 'সূত্র' : 'Source'}<ArrowUpRight size={13} aria-hidden />
            <span className="sr-only"> {bn ? stop.locationBn : stop.location}</span>
          </a>
        </div>
        <div>
          <h4 className="text-sm font-semibold">{bn ? stop.locationBn : stop.location}</h4>
          {(stop.area || stop.venue || stop.time) && <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            {[bn ? stop.areaBn : stop.area, bn ? stop.venueBn : stop.venue, bn ? stop.timeBn : stop.time].filter(Boolean).join(' · ')}
          </p>}
          <p className="mt-1 text-xs leading-relaxed">{bn ? stop.performerBn : stop.performer}</p>
        </div>
      </li>
    ))}</ol>;
  }

  return (
    <section id="promo-fest" aria-labelledby="festival-title" className="scroll-mt-36">
      <h3 id="festival-title" className="text-base font-semibold">{bn ? 'ইউনিটি প্রোমো ফেস্ট ২০২৬–২৭' : 'Unity Promo Fest 2026–27'}</h3>
      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
        {localDate(festivalStart)} – {localDate(festivalEnd)}
      </p>
      {underway && <p className="mt-4 flex items-center gap-2 text-xs font-medium text-[var(--urgent-text)]"><LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />{bn ? 'উৎসব চলছে' : 'Festival underway'}</p>}
      {first && (
        <div className="mt-5 rounded-xl border border-[var(--rule)] bg-[var(--surface-soft)] p-4">
          <p className="text-xs font-semibold text-[var(--accent)]">
            {first.date === today ? (bn ? 'আজকের ঘোষিত অনুষ্ঠান' : 'Announced for today') : (bn ? 'পরবর্তী ঘোষিত অনুষ্ঠান' : 'Next announced stop')}
          </p>
          <p className="mt-1.5 text-base font-semibold">
            {bn ? first.locationBn : first.location} · {localDate(first.date)}
          </p>
          <p className="mt-1 text-sm">{bn ? first.performerBn : first.performer}</p>
        </div>
      )}
      {upcoming.length > 0 && <div className="mt-5">
        <p className="text-xs font-semibold">{bn ? 'আসন্ন ঘোষিত অনুষ্ঠান' : 'Upcoming announced dates'}</p>
        {stops(upcoming)}
      </div>}
      {past.length > 0 && <details className="mt-3 border-t border-[var(--rule)] pt-3">
        <summary className="cursor-pointer text-sm font-semibold">{bn ? 'আগের তারিখ' : 'Earlier dates'} ({past.length})</summary>
        {stops(past)}
      </details>}
      <div className="mt-4 space-y-3 border-t border-[var(--rule)] pt-4 text-xs leading-relaxed text-[var(--muted)]">
        <p>{bn ? 'টিকিট ও প্রবেশের তথ্য নিশ্চিত নয়। যাত্রার আগে আয়োজকের কাছ থেকে স্থান ও সময় জেনে নিন।' : 'Ticketing and admission are unverified. Check the latest venue and time with the organiser before travelling.'}</p>
        <span>{bn ? 'তথ্য যাচাই' : 'Schedule checked'} · <time dateTime={festivalReviewedOn}>{localDate(festivalReviewedOn)}</time></span>
        <a href={organizerChannel} className="flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline">
          {bn ? 'পর্যটন দপ্তরের ঘোষণা' : 'Tripura Tourism announcements'}<ArrowUpRight size={14} aria-hidden />
        </a>
      </div>
      {updates.length > 0 && <div className="mt-6 border-t border-[var(--rule)] pt-5">
        <h3 className="text-sm font-semibold">{bn ? 'উৎসবে সম্পর্কিত খবর' : 'Festival coverage'}</h3>
        <ul className="mt-3 space-y-3 text-sm">
          {updates.map(story => <li key={story.id}>
            <Link href={`/news/${story.slug}`} className="font-medium text-[var(--accent)] hover:underline">{bn && story.title_bn ? story.title_bn : story.title}</Link>
            {story.publisher && <span className="ml-2 text-xs text-[var(--muted)]">{story.publisher}</span>}
          </li>)}
        </ul>
      </div>}
    </section>
  );
}

export default async function TourismPage({ searchParams }: Props) {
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
    <div lang={bn ? 'bn' : 'en'} className="container-x site-page py-8 md:py-10">
      <ContentRefresh />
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
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'পর্যটন' : 'Tourism' }]} />
      <div className="mt-2 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)] lg:grid-rows-[auto_1fr]">
      <header id={hero.slug} className="ui-panel grid min-w-0 scroll-mt-36 overflow-hidden sm:grid-cols-[.9fr_1.1fr] lg:col-start-1 lg:row-start-1">
        <div className="flex flex-col justify-center p-5 sm:p-6">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{bn ? 'ত্রিপুরা ঘুরে দেখুন' : 'Explore Tripura'}</h1>
          <p className="ui-subtitle mt-3">
            {bn ? 'ত্রিপুরার রাজপ্রাসাদ, পাহাড়, হ্রদ ও মন্দির দেখুন। ভ্রমণের সঙ্গে মিলিয়ে ইউনিটি প্রোমো ফেস্টের তারিখ জেনে নিন।' : 'Explore royal palaces, hill villages, lakes and temples across Tripura. Find announced Unity Promo Fest dates to plan your visit.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a href="#places" className="btn btn-teal gap-2 text-sm">{bn ? 'দর্শনীয় স্থান' : 'Places to visit'}<ArrowDown size={16} aria-hidden /></a>
            <a href="#tourism-events" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline">
              {bn ? 'অনুষ্ঠান দেখুন' : 'See events'}<ArrowDown size={15} aria-hidden />
            </a>
          </div>
          <div className="mt-7 border-t border-[var(--rule)] pt-4">
            <h2 className="ui-section-heading">{bn ? hero.titleBn : hero.title}</h2>
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[var(--muted)]">
              <MapPin size={15} aria-hidden />{bn ? hero.areaBn : hero.area}
            </p>
            <p className="mt-2 text-sm leading-relaxed">{bn ? hero.descriptionBn : hero.description}</p>
            <a href={hero.source} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline">
              {bn ? 'সরকারি ভ্রমণ তথ্য' : 'Official visitor information'}<ArrowUpRight size={14} aria-hidden />
            </a>
          </div>
        </div>
        <Photo place={hero} hero />
      </header>

      <aside id="tourism-events" aria-labelledby="tourism-events-title" className="ui-panel min-w-0 scroll-mt-36 border-t-4 border-t-[var(--accent)] p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <h2 id="tourism-events-title" className="ui-section-heading mb-5 flex items-center gap-2">
          <CalendarDays size={19} className="shrink-0 text-[var(--accent)]" aria-hidden />
          {bn ? 'এখন ও আসন্ন অনুষ্ঠান' : 'Ongoing & upcoming events'}
        </h2>
        <Festival bn={bn} updates={updates} />
        {events.length > 0 && <section aria-labelledby="other-events-title" className="mt-6 border-t border-[var(--rule)] pt-5">
          <h3 id="other-events-title" className="text-sm font-semibold">{bn ? 'অন্যান্য অনুষ্ঠান' : 'Other announced events'}</h3>
          <ul className="divide-y divide-[var(--rule)]">
            {events.map(event => <li key={event.id} className="py-3">
              <h4 className="flex items-center gap-2 text-sm font-medium">
                {bn && event.title_bn ? event.title_bn : event.title}
                {isEventLive(event) && <LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                <time dateTime={event.starts_at}>{eventDateLabel(event.date, bn)}{event.timestamp !== undefined && ` · ${eventTime.format(event.timestamp)} IST`}</time>
                {event.venue && ` · ${event.venue}`}
              </p>
              {event.description && <p className="mt-1.5 text-xs leading-relaxed">{event.description}</p>}
              {event.source && <a href={event.source} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline">
                {bn ? 'সূত্র' : 'Event source'}<ArrowUpRight size={13} aria-hidden />
              </a>}
            </li>)}
          </ul>
        </section>}
      </aside>

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
      <section id="places" aria-labelledby="places-title" className="scroll-mt-36">
        <div className="ui-section-title mb-5">
          <h2 id="places-title">{bn ? 'দর্শনীয় স্থান' : 'Places to visit'}</h2>
          <Link href="/explore-tripura">{bn ? 'মানচিত্র দেখুন' : 'Explore the map'}<MapPin size={14} aria-hidden /></Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {destinations.map(place => <article key={place.slug} id={place.slug} className="ui-panel flex min-w-0 scroll-mt-36 flex-col overflow-hidden">
            <Photo place={place} />
            <div className="flex flex-1 flex-col p-4 sm:p-5">
              <h3 className="text-base font-semibold">{bn ? place.titleBn : place.title}</h3>
              <Link href={`/districts/${place.district}`} className="mt-2 inline-flex items-center gap-1.5 text-sm text-[var(--muted)] hover:underline">
                <MapPin size={15} aria-hidden />{bn ? place.areaBn : place.area}
              </Link>
              <p className="mt-2.5 text-sm leading-relaxed">{bn ? place.descriptionBn : place.description}</p>
              <a href={place.source} className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-[var(--accent)] hover:underline">
                {bn ? 'সরকারি ভ্রমণ তথ্য' : 'Official visitor information'}<ArrowUpRight size={14} aria-hidden />
              </a>
            </div>
          </article>)}
        </div>
        <p className="mt-3 text-xs text-[var(--muted)]">
          {bn ? 'ছবিগুলি প্রদর্শনের জন্য আকার বদলানো বা ছাঁটা হতে পারে।' : 'Photos may be resized or cropped for display and retain their listed licences.'}
        </p>
      </section>

      <section aria-labelledby="directory-title" className="mt-9">
        <h2 id="directory-title" className="ui-section-heading">{bn ? 'আরও গন্তব্য' : 'More destinations'}</h2>
        {additional.length > 0 && <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {additional.map(spot => <li key={spot.id}>
            <a href={spot.source_url} className="ui-panel flex h-full items-center justify-between gap-3 p-3.5 text-sm font-medium hover:border-[var(--accent)]">
              {spot.title}<ArrowUpRight size={15} className="shrink-0 text-[var(--accent)]" aria-hidden />
            </a>
          </li>)}
        </ul>}
        <a href={tourismDirectory} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline">
          {bn ? 'ত্রিপুরা পর্যটনের সরকারি তালিকা' : 'Official Tripura Tourism directory'}<ArrowUpRight size={14} aria-hidden />
        </a>
      </section>
      </div>
      </div>
    </div>
  );
}
