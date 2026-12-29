import { api, fmtDate } from '@/lib/api';
import { Crumb, JsonLd } from '@/components/Cards';
import ContentRefresh from '@/components/ContentRefresh';
import Icon from '@/components/Icon';
import NewsPhoto from '@/components/NewsPhoto';
import Link from 'next/link';
import { cookies } from 'next/headers';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import { breadcrumbs, collectionPage, newsCategories, type SearchParams } from '@/lib/seo';
import { NEWS_SECTIONS, getNewsSection, type NewsSectionId } from '@/lib/news-sections';
import { t, type Lang } from '@/lib/i18n';
import styles from '@/app/news/news.module.css';

type NewsItem = {
  id: string;
  slug: string;
  title: string;
  title_bn?: string;
  summary?: string;
  summary_bn?: string;
  category?: string;
  section?: string;
  is_top?: boolean;
  district_slug?: string;
  publisher?: string;
  source_url?: string;
  published_at?: string;
  has_stored_image?: boolean;
  image_local_url?: string;
  image_url?: string;
  image_credit?: string;
  image_source?: string;
  image_alt_text?: string;
  image_status?: string;
};

function NewsGridCard({ story, lang, priority = false }: { story: NewsItem; lang: Lang; priority?: boolean }) {
  const bn = lang === 'bn';
  const title = bn && story.title_bn ? story.title_bn : story.title;
  const summary = bn && story.summary_bn ? story.summary_bn : story.summary;
  const section = getNewsSection(story.section);
  const sectionLabel = section ? (bn ? section.shortBn : section.short) : '';
  const category = (story.category || 'local-events').replaceAll('-', ' ');
  const kicker = sectionLabel || category;
  return (
    <article className={styles.card}>
      <NewsPhoto story={story} lang={lang} priority={priority} />
      <Link href={`/news/${story.slug}`} className={styles.cardLink}>
        <div className={styles.cardBody}>
          <p className={styles.cardKicker}>
            <span>{kicker}</span>
            {story.is_top && section && section.id !== 'top' && <span>· {bn ? 'শীর্ষ' : 'Top'}</span>}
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

const PAGE_SIZE = 12;

function pageItems(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let n = start; n <= end; n += 1) pages.push(n);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export default async function NewsListing({ searchParams = {}, section }: { searchParams?: SearchParams; section?: NewsSectionId }) {
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const sectionDef = section ? getNewsSection(section) : undefined;
  const basePath = sectionDef?.path || '/news';
  const rawPage = Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page;
  const parsedPage = Number.parseInt(rawPage || '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const filters = new URLSearchParams();
  for (const key of ['category', 'district', 'q']) {
    const value = searchParams[key];
    if (typeof value === 'string' && value) filters.set(key, value);
  }
  const apiQuery = new URLSearchParams(filters);
  if (sectionDef) apiQuery.set('section', sectionDef.id);
  apiQuery.set('skip', String((page - 1) * PAGE_SIZE));
  apiQuery.set('limit', String(PAGE_SIZE));
  const data = await api(`/api/news?${apiQuery}`);
  const items = (data?.items || []) as NewsItem[];
  const total = typeof data?.total === 'number' ? data.total : items.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (target: number) => {
    const params = new URLSearchParams(filters);
    if (target > 1) params.set('page', String(target));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };
  const active = filters.get('category');
  const canonicalParams = new URLSearchParams(filters);
  if (page > 1) canonicalParams.set('page', String(page));
  const listPath = canonicalParams.size ? `${basePath}?${canonicalParams}` : basePath;
  const pageTitle = sectionDef
    ? (bn ? sectionDef.titleBn : sectionDef.title)
    : (active ? `Tripura News on ${active.replaceAll('-', ' ')}` : 'Tripura News');
  const pageTitleEn = sectionDef
    ? sectionDef.title
    : (active ? `Tripura News on ${active.replaceAll('-', ' ')}` : 'Tripura News');
  const subtitle = sectionDef
    ? (bn ? sectionDef.descriptionBn : sectionDef.description)
    : (bn ? 'মূল উৎসের শিরোনাম ও লিংক দেখুন। পুরো প্রতিবেদন মূল প্রকাশকের ওয়েবসাইটে পড়ুন।' : 'Source headlines and links. Read the full report at the original publisher.');
  const kicker = sectionDef
    ? (bn ? sectionDef.kickerBn : sectionDef.kicker)
    : (bn ? 'ত্রিপুরা' : 'Tripura');
  const searchDescription = sectionDef
    ? (bn ? `${sectionDef.titleBn} বিষয়ে খবর খুঁজুন।` : `Search ${sectionDef.title.toLowerCase()}.`)
    : (bn ? 'খবর খুঁজুন…' : 'Search news…');
  const crumbs = [
    { label: bn ? 'হোম' : 'Home', href: '/' },
    { label: bn ? 'খবর' : 'News', ...(sectionDef ? { href: '/news' } : {}) },
    ...(sectionDef ? [{ label: bn ? sectionDef.shortBn : sectionDef.short, ...(active ? { href: sectionDef.path } : {}) }] : []),
    ...(active ? [{ label: active.replaceAll('-', ' ') }] : []),
  ];
  return (
    <div lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <ContentRefresh />
        <JsonLd data={breadcrumbs([
          { name: 'Home', path: '/' },
          { name: 'News', path: '/news' },
          ...(sectionDef ? [{ name: sectionDef.title, path: sectionDef.path }] : []),
          ...(active ? [{ name: active.replaceAll('-', ' '), path: listPath }] : []),
        ])} />
        {data && items.length > 0 && (
          <JsonLd data={collectionPage({
            name: bn ? pageTitle : pageTitleEn,
            description: sectionDef
              ? sectionDef.description
              : (bn
                ? 'মূল উৎসের শিরোনাম ও লিংকসহ ত্রিপুরার সাম্প্রতিক খবর।'
                : 'Recent Tripura headlines with publisher attribution and links to original reports.'),
            path: listPath,
            language: bn ? 'bn-IN' : 'en-IN',
            items: items.map(story => ({
              name: bn && story.title_bn ? story.title_bn : story.title,
              url: `/news/${story.slug}`,
              description: bn && story.summary_bn ? story.summary_bn : story.summary,
            })),
          })} />
        )}
        <Crumb items={crumbs} />
        <header className={styles.masthead}>
          <div className={styles.mastheadRow}>
            <div className={styles.mastheadCopy}>
              <span className={styles.kicker}>{kicker}</span>
              <h1 className={styles.title}>{pageTitle}</h1>
              <p className={styles.subtitle}>{subtitle}</p>
            </div>
            <form className={styles.search} role="search" action={basePath}>
              {active && <input type="hidden" name="category" value={active} />}
              {filters.get('district') && <input type="hidden" name="district" value={filters.get('district') || ''} />}
              <span className={styles.searchField}>
                <Icon icon={Search01Icon} size={16} />
                <input
                  name="q"
                  defaultValue={filters.get('q') || ''}
                  placeholder={searchDescription}
                  aria-label={searchDescription}
                />
              </span>
              <button className={styles.searchBtn}>{bn ? 'খুঁজুন' : 'Search'}</button>
            </form>
          </div>
          <nav aria-label={bn ? 'সংবাদ বিভাগ' : 'News sections'} className={styles.sections}>
            <Link href="/news" aria-current={!sectionDef ? 'page' : undefined} className={styles.sectionLink}>
              {bn ? 'সব খবর' : 'All news'}
            </Link>
            {NEWS_SECTIONS.map(item => (
              <Link
                key={item.id}
                href={item.path}
                aria-current={sectionDef?.id === item.id ? 'page' : undefined}
                className={styles.sectionLink}
              >
                {bn ? item.shortBn : item.short}
              </Link>
            ))}
          </nav>
          <nav aria-label={bn ? 'বিষয়ভিত্তিক খবর' : 'News categories'} className={styles.categories}>
            {newsCategories.map(category => (
              <Link
                key={category}
                href={`${basePath}?category=${category}`}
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
              <Link href={pageHref(page)}>
                {bn ? 'আবার চেষ্টা করুন' : 'Retry'}<Icon icon={ArrowRight01Icon} size={13} />
              </Link>
            </div>
          ) : items.length ? (
            <>
              <div className={styles.grid}>
                {items.map((story, index) => (
                  <NewsGridCard key={story.id} story={story} lang={lang} priority={index === 0 && page === 1} />
                ))}
              </div>
              {totalPages > 1 && (
                <nav className={styles.pagination} aria-label={bn ? 'পৃষ্ঠা নেভিগেশন' : 'Pagination'}>
                  {page > 1 && (
                    <Link href={pageHref(page - 1)} className={`${styles.pageLink} ${styles.pageArrow}`} rel="prev">
                      {bn ? 'আগের' : 'Previous'}
                    </Link>
                  )}
                  <span className={styles.pageList}>
                    {pageItems(page, totalPages).map((entry, index) =>
                      entry === 'ellipsis' ? (
                        <span key={`ellipsis-${index}`} className={styles.pageEllipsis} aria-hidden="true">…</span>
                      ) : (
                        <Link
                          key={entry}
                          href={pageHref(entry)}
                          className={`${styles.pageLink} ${entry === page ? styles.pageLinkActive : ''}`.trim()}
                          aria-current={entry === page ? 'page' : undefined}
                          aria-label={bn ? `পৃষ্ঠা ${entry}` : `Page ${entry}`}
                        >
                          {entry}
                        </Link>
                      ),
                    )}
                  </span>
                  {page < totalPages && (
                    <Link href={pageHref(page + 1)} className={`${styles.pageLink} ${styles.pageArrow}`} rel="next">
                      {bn ? 'পরের' : 'Next'}
                    </Link>
                  )}
                </nav>
              )}
            </>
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
