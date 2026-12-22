import Link from 'next/link';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { api } from '@/lib/api';
import LiveIndicator from '@/components/LiveIndicator';
import { eventDateLabel, festivalState, indiaToday, isEventLive, isListedFestivalStop, upcomingEvents } from '@/lib/tripura-events';

export default async function EventSpotlight({ bn }: { bn: boolean }) {
  const today = indiaToday();
  const festival = festivalState(today);
  const stop = festival.underway ? festival.upcoming[0] : undefined;
  const events = upcomingEvents(await api('/api/events'), today)
    .filter(event => event.date === today && !isListedFestivalStop(event));
  if (!stop && !events.length) return null;

  return (
    <section aria-labelledby="home-events-title" className="ui-panel border-l-4 border-l-[var(--accent)] bg-[var(--surface)] p-4">
      <h2 id="home-events-title" className="ui-section-heading flex items-center gap-2">
        <CalendarDays size={18} className="text-[var(--accent)]" aria-hidden />
        {bn ? 'এখন চলছে' : 'What’s live'}
      </h2>
      <div className="mt-3 space-y-3">
        {stop && (
          <div>
            <p className="flex items-center gap-2 text-xs font-medium text-[var(--urgent-text)]">
              <LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />
              {bn ? 'উৎসব চলছে' : 'Festival underway'}
            </p>
            <Link href="/tourism#promo-fest" className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
              {bn ? 'ইউনিটি প্রোমো ফেস্ট ২০২৬–২৭' : 'Unity Promo Fest 2026–27'}
              <ArrowRight size={14} className="shrink-0" aria-hidden />
            </Link>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              {stop.date === today ? (bn ? 'আজ' : 'Today') : (bn ? 'পরবর্তী অনুষ্ঠান' : 'Next stop')}
              {' · '}{bn ? stop.locationBn : stop.location}{' · '}
              <time dateTime={stop.date}>{eventDateLabel(stop.date, bn)}</time>
              {stop.performer && <> · {bn ? stop.performerBn : stop.performer}</>}
            </p>
          </div>
        )}
        {events.slice(0, 2).map(event => (
          <div key={event.id}>
            <Link href="/tourism#tourism-events" className="inline-flex items-center gap-2 text-sm font-semibold hover:underline">
              {bn && event.title_bn ? event.title_bn : event.title}
              {isEventLive(event) && <LiveIndicator label={bn ? 'এখন চলছে' : 'Live now'} />}
            </Link>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bn ? 'আজকের ঘোষিত অনুষ্ঠান' : 'Scheduled today'}{event.venue && ` · ${event.venue}`}
            </p>
          </div>
        ))}
        {events.length > 2 && <Link href="/tourism#tourism-events" className="text-xs font-medium text-[var(--accent)] hover:underline">{bn ? 'সব অনুষ্ঠান' : 'All events'}</Link>}
      </div>
    </section>
  );
}
