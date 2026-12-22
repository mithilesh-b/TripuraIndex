import Link from 'next/link';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { api } from '@/lib/api';
import LiveIndicator from '@/components/LiveIndicator';
import { eventDateLabel, festivalState, indiaToday, isEventLive, isListedFestivalStop, upcomingEvents } from '@/lib/tripura-events';
import styles from '../home.module.css';

export default async function EventSpotlight({ bn }: { bn: boolean }) {
  const today = indiaToday();
  const festival = festivalState(today);
  const stop = festival.underway ? festival.upcoming[0] : undefined;
  const events = upcomingEvents(await api('/api/events'), today)
    .filter(event => event.date === today && !isListedFestivalStop(event));
  if (!stop && !events.length) return null;
  const tourism = bn ? '/tourism?lang=bn' : '/tourism';
  const schedule = `${tourism}#${stop && !events.length ? 'promo-fest' : 'tourism-events'}`;

  return (
    <div className={styles.liveStrip}>
      <h2 id="home-events-title" className={styles.liveHeading}>
        <CalendarDays size={16} aria-hidden />
        {bn ? 'এখন চলছে' : 'What’s live'}
      </h2>
      <ul className={styles.liveItems} aria-labelledby="home-events-title">
        {stop && (
          <li>
            <Link href={`${tourism}#promo-fest`}>
              <LiveIndicator label={bn ? 'উৎসব চলছে' : 'Festival underway'} />
              {bn ? 'ইউনিটি প্রোমো ফেস্ট ২০২৬–২৭' : 'Unity Promo Fest 2026–27'}
            </Link>
            <span className={styles.liveDetail}>
              {bn ? stop.locationBn : stop.location}{' · '}
              <time dateTime={stop.date}>{eventDateLabel(stop.date, bn)}</time>
            </span>
          </li>
        )}
        {events.slice(0, stop ? 1 : 2).map(event => (
          <li key={event.id}>
            <Link href={`${tourism}#tourism-events`}>
              {bn && event.title_bn ? event.title_bn : event.title}
              {isEventLive(event) && <LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />}
            </Link>
            <span className={styles.liveDetail}>
              {bn ? 'আজকের ঘোষিত অনুষ্ঠান' : 'Scheduled today'}{event.venue && ` · ${event.venue}`}
            </span>
          </li>
        ))}
      </ul>
      <Link href={schedule} className={styles.liveSchedule}>
        {bn ? 'সময়সূচি দেখুন' : 'View schedule'}<ArrowRight size={14} aria-hidden />
      </Link>
    </div>
  );
}
