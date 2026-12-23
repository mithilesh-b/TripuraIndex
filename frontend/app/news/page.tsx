import { api, fmtDate } from '@/lib/api';
import { Crumb } from '@/components/Cards';
import ContentRefresh from '@/components/ContentRefresh';
import Icon from '@/components/Icon';
import NewsPhoto from '@/components/NewsPhoto';
import Link from 'next/link';
import { cookies } from 'next/headers';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import { newsCategories, newsMetadata, type SearchParams } from '@/lib/seo';
import { t, type Lang } from '@/lib/i18n';
import styles from './news.module.css';

export const dynamic = 'force-dynamic';

export function generateMetadata({ searchParams = {} }: { searchParams?: SearchParams }) {
  const category = typeof searchParams.category === 'string' && newsCategories.includes(searchParams.category) ? searchParams.category : '';
  return newsMetadata(category, !searchParams.q && !searchParams.district && (!searchParams.category || Boolean(category)));
}

type NewsItem = {
  id: string;
  slug: string;
  title: string;
  title_bn?: string;
  summary?: string;
  summary_bn?: string;
  category?: string;
  district_slug?: string;
  publisher?: string;
  published_at?: string;
};

function NewsGridCard({ story, lang, featured = false }: { story: NewsItem; lang: Lang; featured?: boolean }) {
  const bn = lang === 'bn';
  const title = bn && story.title_bn ? story.title_bn : story.title;
  const summary = bn && story.summary_bn ? story.summary_bn : story.summary;
  const category = (story.category || 'local-events').replaceAll('-', ' ');
  return (
    <article className={`${styles.card} ${featured ? styles.featured : ''}`.trim()}>
      <NewsPhoto story={story} lang={lang} priority={featured} />
      <Link href={`/news/${story.slug}`} className={styles.cardLink}>
        <div className={styles.cardBody}>
          <p className={styles.cardKicker}>
            <span>{category}</span>
            {story.district_slug && <span>· {story.district_slug.replaceAll('-', ' ')}</span>}
          </p>
          <h3 className={styles.cardTitle}>{title}</h3>
          {summary && <p className={styles.cardSummary}>{summary}</p>}
          {(story.publisher || story.published_at) && <p className={styles.cardMeta}>
            {story.publisher && <span>{story.publisher}</span>}
            {story.published_at && <time dateTime={story.published_at}>{fmtDate(story.published_at)}</time>}
          </p>}
        </div>
      </Link>
    </article>
  );
}

export default async function Page({ searchParams = {} }: { searchParams?: SearchParams }) {
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const q = new URLSearchParams();
  for (const key of ['category', 'district', 'q']) {
    const value = searchParams[key];
    if (typeof value === 'string' && value) q.set(key, value);
  }
  const data = await api(`/api/news?limit=60&${q}`);
  const items = (data?.items || []) as NewsItem[];
  const active = q.get('category');
  return (
    <div lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <ContentRefresh />
        <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'খবর' : 'News' }]} />
        <header className={styles.masthead}>
          <div className={styles.mastheadRow}>
            <div className={styles.mastheadCopy}>
              <span className={styles.kicker}>{bn ? 'ত্রিপুরা' : 'Tripura'}</span>
              <h1 className={styles.title}>{bn ? 'ত্রিপুরার খবর' : 'Tripura News'}</h1>
              <p className={styles.subtitle}>
                {bn ? 'মূল উৎসের শিরোনাম ও লিংক দেখুন। পুরো প্রতিবেদন মূল প্রকাশকের ওয়েবসাইটে পড়ুন।' : 'Source headlines and links. Read the full report at the original publisher.'}
              </p>
            </div>
            <form className={styles.search} role="search">
              {active && <input type="hidden" name="category" value={active} />}
              <span className={styles.searchField}>
                <Icon icon={Search01Icon} size={16} />
                <input
                  name="q"
                  defaultValue={q.get('q') || ''}
                  placeholder={bn ? 'খবর খুঁজুন…' : 'Search news…'}
                  aria-label={bn ? 'খবর খুঁজুন' : 'Search news'}
                />
              </span>
              <button className={styles.searchBtn}>{bn ? 'খুঁজুন' : 'Search'}</button>
            </form>
          </div>
          <nav aria-label={bn ? 'বিষয়ভিত্তিক খবর' : 'News categories'} className={styles.categories}>
            <Link href="/news" aria-current={!active ? 'page' : undefined} className={styles.categoryLink}>
              {bn ? 'সব খবর' : 'All news'}
            </Link>
            {newsCategories.map(category => (
              <Link
                key={category}
                href={`/news?category=${category}`}
                aria-current={active === category ? 'page' : undefined}
                className={styles.categoryLink}
              >
                {category.replaceAll('-', ' ')}
              </Link>
            ))}
          </nav>
        </header>
        <section className={styles.list} aria-label={bn ? 'খবরের তালিকা' : 'News list'}>
          {!data ? (
            <div role="alert" className={styles.error}>
              <p>{bn ? 'খবর লোড করা যায়নি। আবার চেষ্টা করুন।' : 'Could not load news. Please try again.'}</p>
              <Link href={`/news?${q}`}>
                {bn ? 'আবার চেষ্টা করুন' : 'Retry'}<Icon icon={ArrowRight01Icon} size={13} />
              </Link>
            </div>
          ) : items.length ? (
            <div className={styles.grid}>
              {items.map((story, index) => (
                <NewsGridCard key={story.id} story={story} lang={lang} featured={index === 0 && items.length > 1} />
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <p>{t(lang, 'empty')}</p>
              <Link href="/editorial-policy">
                {bn ? 'আমরা কীভাবে উৎস যাচাই করি' : 'How we verify sources'}<Icon icon={ArrowRight01Icon} size={13} />
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
