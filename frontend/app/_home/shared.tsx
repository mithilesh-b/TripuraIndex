import Link from 'next/link';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import { fmtDate } from '@/lib/api';
import { t, type Lang } from '@/lib/i18n';
import Icon from '@/components/Icon';
import styles from '../home.module.css';

export type Item = {
  id: string;
  slug: string;
  title: string;
  title_bn?: string;
};

export type Story = Item & {
  canonical_url?: string;
  created_at?: string;
  district_slug?: string;
  category?: string;
  image_url?: string;
  image_credit?: string;
  image_source?: string;
  image_alt_text?: string;
  image_status?: string;
  has_stored_image?: boolean;
  image_local_url?: string;
  summary?: string;
  summary_bn?: string;
  source_url?: string;
  publisher?: string;
  published_at?: string;
};

export type SectionProps<T> = { items: T[]; lang: Lang };

export function titleFor(item: Item, lang: Lang) {
  return lang === 'bn' && item.title_bn ? item.title_bn : item.title;
}

export function Heading({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className={styles.sectionTitle}>
      <h2>{title}</h2>
      <Link href={href} aria-label={`${link} – ${title}`}>{link}<Icon icon={ArrowRight01Icon} size={14} /></Link>
    </div>
  );
}

export function Byline({ story, lang, lead = false }: { story: Story; lang: Lang; lead?: boolean }) {
  if (!story.publisher && !story.published_at && !lead) return null;
  return (
    <div className={styles.meta}>
      {story.publisher && <span>{story.publisher}</span>}
      {story.published_at && <time dateTime={story.published_at}>{fmtDate(story.published_at)}</time>}
      {lead && story.source_url && (
        <a href={story.source_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline">
          {t(lang, 'source')}<Icon icon={ArrowUpRight01Icon} size={13} />
        </a>
      )}
    </div>
  );
}
