import { festivalEnd, festivalStart, festivalStops } from './tripura-tourism';

export function indiaToday(now = new Date()) {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
}

export function eventDateLabel(date: string, bengali: boolean) {
  return new Intl.DateTimeFormat(bengali ? 'bn-IN' : 'en-IN', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
  }).format(new Date(`${date}T00:00:00Z`));
}

export function festivalState(today: string) {
  return {
    underway: today >= festivalStart && today <= festivalEnd,
    upcoming: festivalStops.filter(stop => stop.date >= today),
    past: festivalStops.filter(stop => stop.date < today),
  };
}

export function isListedFestivalStop(event: { date: string; title: string }) {
  return /promo\s*fest|প্রোমো\s*ফেস্ট/i.test(event.title)
    && festivalStops.some(stop => stop.date === event.date);
}

type PublicEvent = {
  id: string;
  title: string;
  title_bn?: string;
  description?: string;
  starts_at: string;
  venue?: string;
  source_url?: string;
};

export function upcomingEvents(data: PublicEvent[] | null, today: string) {
  if (!Array.isArray(data)) return [];
  return data.flatMap(event => {
    if (typeof event.starts_at !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(event.starts_at) || !event.title) return [];
    const timestamp = Date.parse(event.starts_at);
    if (!Number.isFinite(timestamp)) return [];

    // A source without a timezone supplies a calendar date only.
    const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(event.starts_at);
    const date = hasTimezone ? indiaToday(new Date(timestamp)) : event.starts_at.slice(0, 10);
    if (date < today) return [];
    const source = typeof event.source_url === 'string' && /^https?:\/\/[^\s]+$/i.test(event.source_url)
      ? event.source_url : undefined;
    return [{ ...event, date, timestamp: hasTimezone ? timestamp : undefined, source }];
  }).sort((a, b) => a.date.localeCompare(b.date) || (a.timestamp ?? 0) - (b.timestamp ?? 0));
}

export function isEventLive(event: { date: string; timestamp?: number }, now = new Date()) {
  return event.date === indiaToday(now) && (event.timestamp === undefined || event.timestamp <= now.getTime());
}
