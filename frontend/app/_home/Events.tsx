import { Heading, titleFor, type SectionProps, type Item } from './shared';
import { t } from '@/lib/i18n';
import styles from '../home.module.css';

type Event = Item & { venue?: string; starts_at?: string; description?: string };

export default function Events({ items: events, lang }: SectionProps<Event>) {
  if (!events.length) return null;
  const bn = lang === 'bn';
  const viewAll = bn ? 'সব দেখুন' : 'View all';
  return (
    <section>
      <Heading title={t(lang, 'events')} href="/events" link={viewAll} />
      <div className={styles.rows}>
        {events.map(event => (
          <article key={event.id} className="py-4">
            <h3 className="font-semibold">{titleFor(event, lang)}</h3>
            <p className={styles.meta}>
              {event.venue}
              {event.starts_at && <time dateTime={event.starts_at}>{new Date(event.starts_at).toLocaleString(bn ? 'bn-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })}</time>}
            </p>
            <p className="mt-2 text-sm">{event.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
