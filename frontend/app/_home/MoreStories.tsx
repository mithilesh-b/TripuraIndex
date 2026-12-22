import Link from 'next/link';
import NewsPhoto from '@/components/NewsPhoto';
import {getNewsPhoto} from '@/lib/news-photos';
import { Byline, Heading, titleFor, type SectionProps, type Story } from './shared';

export default function MoreStories({ items, lang }: SectionProps<Story>) {
  if (!items.length) return null;
  const bn = lang === 'bn';
  const viewAll = bn ? 'সব দেখুন' : 'View all';
  return (
    <section>
      <Heading title={bn ? 'ত্রিপুরার আরও খবর' : 'More from Tripura'} href="/news" link={viewAll} />
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(story => (
          <article key={story.id} className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-3 transition hover:border-[var(--accent)]">
            {getNewsPhoto(story) && <NewsPhoto story={story} lang={lang}/>}
            <div className="space-y-2 px-1 py-2">
              <Link href={`/news/${story.slug}`}>
              <h3 className="font-semibold leading-snug tracking-[-0.015em]">{titleFor(story, lang)}</h3>
              </Link>
              <Byline story={story} lang={lang} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
