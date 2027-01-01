import Link from 'next/link';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import { api } from '@/lib/api';
import Icon from '@/components/Icon';
import LiveIndicator from '@/components/LiveIndicator';
import { eventDateLabel, festivalState, indiaToday, isEventLive, isListedFestivalStop, upcomingEvents } from '@/lib/tripura-events';
import { festivalEnd, festivalStart } from '@/lib/tripura-tourism';
import styles from '../home.module.css';

type SidebarEntry = {
  key: string;
  date: string;
  kind: 'festival' | 'event';
  title: string;
  meta?: string;
  href: string;
  external: boolean;
  live: boolean;
};

export default async function SidebarEvents({ bn }: { bn: boolean }) {
  const today = indiaToday();
  const festival = festivalState(today);
  const upcoming = upcomingEvents(await api('/api/events'), today).filter(event => !isListedFestivalStop(event));
  const time = new Intl.DateTimeFormat(bn ? 'bn-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit',
  });
  const tourism = bn ? '/tourism?lang=bn' : '/tourism';
  const nextStop = festival.upcoming[0];

  const eventEntries: SidebarEntry[] = upcoming.map(event => ({
    key: `event-${event.id}`,
    date: event.date,
    kind: 'event',
    title: bn && event.title_bn ? event.title_bn : event.title,
    meta: [
      event.timestamp !== undefined ? `${time.format(event.timestamp)} IST` : undefined,
      event.venue,
    ].filter(Boolean).join(' · ') || undefined,
    href: event.source || `${tourism}#tourism-events`,
    external: Boolean(event.source),
    live: isEventLive(event),
  }));

  const festivalEntries: SidebarEntry[] = festival.upcoming
    // While the festival is underway the next stop is highlighted above.
    .filter(stop => !(festival.underway && stop === nextStop))
    .map(stop => ({
      key: `festival-${stop.date}-${stop.location}`,
      date: stop.date,
      kind: 'festival',
      title: bn ? stop.locationBn : stop.location,
      meta: (bn ? stop.performerBn || stop.performer : stop.performer) || undefined,
      href: `${tourism}#promo-fest`,
      external: false,
      live: false,
    }));

  const entries = [...eventEntries, ...festivalEntries].slice(0, 5);
  const hasFestival = festival.underway || festival.upcoming.length > 0;

  return (
    <section className={`${styles.panel} ${styles.eventsPanel}`} aria-labelledby="home-sidebar-events-title">
      <h2 id="home-sidebar-events-title" className={styles.alertBadge}>
        <Icon icon={Calendar03Icon} size={15} />
        {bn ? 'ইভেন্ট ও উৎসব' : 'Events & festivals'}
      </h2>

      {hasFestival && (
        <div className={styles.eventNow}>
          <p className={styles.eventNowStatus}>
            {festival.underway && <LiveIndicator label={bn ? 'উৎসব চলছে' : 'Festival underway'} />}
            {festival.underway
              ? (bn ? 'উৎসব চলছে' : 'Festival underway')
              : (bn ? 'আসন্ন উৎসব' : 'Upcoming festival')}
          </p>
          <h3 className={styles.eventNowTitle}>
            <Link href={`${tourism}#promo-fest`}>
              {bn ? 'ইউনিটি প্রোমো ফেস্ট ২০২৬–২৭' : 'Unity Promo Fest 2026–27'}
            </Link>
          </h3>
          <p className={styles.eventNowDates}>
            {eventDateLabel(festivalStart, bn)} – {eventDateLabel(festivalEnd, bn)}
          </p>
          {nextStop && (
            <div className={styles.eventNext}>
              <span>{bn ? 'পরবর্তী ঘোষিত স্টপ' : 'Next announced stop'}</span>
              <strong>
                {bn ? nextStop.locationBn : nextStop.location} · {eventDateLabel(nextStop.date, bn)}
              </strong>
              {(nextStop.performer || nextStop.performerBn) && (
                <small>{bn ? nextStop.performerBn || nextStop.performer : nextStop.performer}</small>
              )}
            </div>
          )}
        </div>
      )}

      {entries.length > 0 ? (
        <ul className={styles.eventList}>
          {entries.map(entry => (
            <li key={entry.key}>
              <div className={styles.eventMetaRow}>
                <time className={styles.eventDate} dateTime={entry.date}>{eventDateLabel(entry.date, bn)}</time>
                <span className={styles.eventKind}>
                  {entry.live && <LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />}
                  {entry.kind === 'festival'
                    ? (bn ? 'উৎসব' : 'Festival')
                    : (bn ? 'ইভেন্ট' : 'Event')}
                </span>
              </div>
              <h3 className={styles.eventTitle}>
                {entry.external ? (
                  <a href={entry.href} target="_blank" rel="noopener noreferrer">
                    {entry.title}
                    <Icon icon={ArrowUpRight01Icon} size={12} />
                  </a>
                ) : (
                  <Link href={entry.href}>{entry.title}</Link>
                )}
              </h3>
              {entry.meta && <p className={styles.eventMeta}>{entry.meta}</p>}
            </li>
          ))}
        </ul>
      ) : !hasFestival ? (
        <p className={styles.empty}>
          {bn ? 'এই মুহূর্তে কোনো লাইভ বা আসন্ন ইভেন্ট ঘোষণা করা হয়নি।' : 'No live or upcoming events announced right now.'}
        </p>
      ) : null}

      <Link href={`${tourism}#tourism-events`} className={styles.alertAction}>
        {bn ? 'সব ইভেন্ট ও সময়সূচি' : 'View events & schedule'}
        <Icon icon={ArrowRight01Icon} size={15} />
      </Link>
    </section>
  );
}
