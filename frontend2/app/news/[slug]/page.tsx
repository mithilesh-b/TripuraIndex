import { api, fmtDate, siteUrl } from '@/lib/api';
import { BnPending, Crumb, JsonLd } from '@/components/Cards';
import NewsPhoto from '@/components/NewsPhoto';
import { getNewsPhoto } from '@/lib/news-photos';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { breadcrumbs, detailPath, isOriginalArticle, newsCategories, newsMetadata, noIndex, organizationId, pageMetadata, publicationDate, websiteId } from '@/lib/seo';
import { cache } from 'react';
import { ArrowRight, ArrowUpRight, Bookmark, Share2 } from 'lucide-react';
import type { Metadata } from 'next';
import { type Lang } from '@/lib/i18n';
import styles from './detail.module.css';

export const dynamic = 'force-dynamic';
const tryArticle = cache((slug: string) => api(`/api/news-by-slug/${encodeURIComponent(slug)}`));

export async function generateMetadata(props: any): Promise<Metadata> {
  const params = await props.params;
  const n = await tryArticle(params.slug);
  if (!n) {
    const topic = params.slug.replaceAll('-', ' ');
    if (newsCategories.includes(params.slug)) return newsMetadata(params.slug);
    return { title: `${topic} | News`, robots: noIndex };
  }
  const result = pageMetadata(detailPath('news', n.slug), n.title, (n.summary || n.title).slice(0, 160));
  if (isOriginalArticle(n)) {
    result.openGraph = {
      ...result.openGraph,
      type: 'article',
      publishedTime: publicationDate(n.published_at),
      modifiedTime: publicationDate(n.last_checked_at) || publicationDate(n.published_at),
      section: n.category ? n.category.replaceAll('-', ' ') : undefined,
    };
  }
  return result;
}

function StoryCard({ story, lang }: { story: any; lang: Lang }) {
  const bn = lang === 'bn';
  const title = bn && story.title_bn ? story.title_bn : story.title;
  const category = (story.category || 'local-events').replaceAll('-', ' ');
  return (
    <article className={styles.card}>
      <NewsPhoto story={story} lang={lang} />
      <Link href={`/news/${story.slug}`} className={styles.cardLink}>
        <p className={styles.cardKicker}>
          {category}
          {story.district_slug ? ` · ${story.district_slug.replaceAll('-', ' ')}` : ''}
        </p>
        <h3 className={styles.cardTitle}>{title}</h3>
        {(story.publisher || story.published_at) && (
          <p className={styles.cardMeta}>
            {story.publisher && <span>{story.publisher}</span>}
            {story.publisher && story.published_at && ' · '}
            {story.published_at && <time dateTime={story.published_at}>{fmtDate(story.published_at)}</time>}
          </p>
        )}
      </Link>
    </article>
  );
}

export default async function Page(props: any) {
  const params = await props.params;
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const slug = params.slug;
  const article = await tryArticle(slug);
  if (!article) {
    const districts = await api('/api/districts');
    const isDistrict = (districts || []).some((d: any) => d.slug === slug);
    if (newsCategories.includes(slug) || isDistrict) {
      const qs = isDistrict ? `district=${slug}` : `category=${slug}`;
      const data = await api(`/api/news?limit=60&${qs}`);
      const items = data?.items || [];
      const label = slug.replaceAll('-', ' ');
      return (
        <div lang={lang} className={styles.shell}>
          <div className={`container-x ${styles.page}`}>
            <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'খবর' : 'News', href: '/news' }, { label }]} />
            <header className={styles.header}>
              <p className={styles.kicker}><span>{bn ? 'খবর' : 'News'}</span><span>{label}</span></p>
              <h1 className={`${styles.title} capitalize`}>{label} — {bn ? 'ত্রিপুরার খবর' : 'Tripura News'}</h1>
              <p className={styles.summary}>
                {bn
                  ? 'এই বিষয়ে ত্রিপুরা ও জাতীয় উৎসের যাচাইকৃত সংক্ষিপ্ত খবর। প্রতিটি গল্প মূল প্রকাশকের সঙ্গে যুক্ত।'
                  : `Verified reporting summaries from Tripura and national sources covering ${label}. Each story links to its original publisher.`}
              </p>
            </header>
            <section className={styles.related} aria-label={bn ? 'খবরের তালিকা' : 'News list'}>
              {items.length ? (
                <div className={styles.cardGrid}>
                  {items.map((n: any) => <StoryCard key={n.id} story={n} lang={lang} />)}
                </div>
              ) : (
                <div className={styles.empty}>
                  <p>{bn ? 'এই বিষয়ে এখনও কোনো যাচাইকৃত খবর নেই।' : 'No verified content is available here yet.'}</p>
                </div>
              )}
            </section>
          </div>
        </div>
      );
    }
    notFound();
  }
  const n = article;
  const title = bn && n.title_bn ? n.title_bn : n.title;
  const summary = bn && n.summary_bn ? n.summary_bn : n.summary;
  const category = (n.category || '').replaceAll('-', ' ');
  const district = n.district_slug ? n.district_slug.replaceAll('-', ' ') : '';
  const path = detailPath('news', n.slug);
  const original = isOriginalArticle(n);
  const published = publicationDate(n.published_at);
  const contentLanguage = bn && n.title_bn ? 'bn' : n.language === 'bn' ? 'bn' : 'en';
  const schemaLanguage = contentLanguage === 'bn' ? 'bn-IN' : 'en-IN';
  const related = n.related || [];
  const photo = getNewsPhoto(n);
  const imagePath = n.has_stored_image
    ? `/api/news-image/${encodeURIComponent(n.slug)}`
    : photo ? photo.src : null;
  const hasPhoto = Boolean(imagePath);
  const absoluteImage = imagePath ? new URL(imagePath, siteUrl).href : null;
  const modified = publicationDate(n.last_checked_at) || published;
  const pageUrl = `${siteUrl}${path}`;

  return (
    <article lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <JsonLd data={original ? {
          '@context': 'https://schema.org', '@type': 'NewsArticle', '@id': `${pageUrl}#article`,
          headline: title, description: summary || title,
          url: pageUrl, mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
          inLanguage: schemaLanguage, datePublished: published, dateModified: modified,
          ...(absoluteImage ? { image: [absoluteImage] } : {}),
          ...(category ? { articleSection: category } : {}),
          isAccessibleForFree: true,
          author: { '@type': 'Organization', name: 'Tripura Index', url: `${siteUrl}/about` },
          publisher: { '@id': organizationId },
          isPartOf: { '@id': websiteId },
        } : {
          '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${pageUrl}#webpage`,
          name: title, description: summary || title, url: pageUrl,
          inLanguage: schemaLanguage, datePublished: published, dateModified: modified,
          isPartOf: { '@id': websiteId }, publisher: { '@id': organizationId },
          ...(n.publisher ? { about: { '@type': 'Organization', name: n.publisher } } : {}),
          ...(n.source_url && { citation: {
            '@type': 'CreativeWork', url: n.source_url, name: n.title, datePublished: published,
            ...(n.publisher && { publisher: { '@type': 'Organization', name: n.publisher } }),
          } }),
        }} />
        <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'News', path: '/news' }, { name: title, path }])} />
        <Crumb items={[
          { label: bn ? 'হোম' : 'Home', href: '/' },
          { label: bn ? 'খবর' : 'News', href: '/news' },
          { label: n.category || 'News', href: n.category ? `/news/${n.category}` : undefined },
          { label: title },
        ]} />

        <header className={styles.header}>
          <p className={`${styles.kicker} capitalize`}>
            <span>{category || (bn ? 'খবর' : 'News')}</span>
            {district && <span>{district}</span>}
          </p>
          <h1 lang={contentLanguage} className={styles.title}>{title}</h1>
          {summary && <p className={styles.summary}>{summary}</p>}
          <div className={styles.meta}>
            {n.publisher && <span className={styles.publisher}>{n.publisher}</span>}
            {published && (
              <span>
                {original ? (bn ? 'প্রকাশিত' : 'Published') : (bn ? 'মূল প্রকাশের তারিখ' : 'Source publication date')}{' '}
                <time dateTime={published}>{fmtDate(published)}</time>
              </span>
            )}
            <span>{bn ? 'সর্বশেষ যাচাই' : 'Last checked'} {fmtDate(n.last_checked_at) || '—'}</span>
          </div>
          <BnPending item={n} lang={lang} />
        </header>

        {hasPhoto && (
          <div className={styles.hero}>
            <NewsPhoto story={n} lang={lang} priority linked={false} />
          </div>
        )}

        <div className={styles.layout}>
          <div className={styles.main}>
            <section aria-label={bn ? 'উৎসের তথ্য' : 'Source information'}>
              <div className={styles.panel}>
                <h2 className={styles.sectionTitle}>{bn ? 'উৎস ও বিবরণ' : 'Source & details'}</h2>
                <dl className={styles.rows}>
                  <div className={styles.row}>
                    <dt>{bn ? 'প্রকাশক' : 'Publisher'}</dt>
                    <dd>{n.publisher || (bn ? 'মূল উৎস দেখুন' : 'See original source')}</dd>
                  </div>
                  <div className={styles.row}>
                    <dt>{bn ? 'বিষয় / জেলা' : 'Category / District'}</dt>
                    <dd className="capitalize">{category}{district ? ` · ${district}` : ''}</dd>
                  </div>
                  {n.organizations?.length > 0 && (
                    <div className={styles.row}>
                      <dt>{bn ? 'সংস্থা' : 'Organisations'}</dt>
                      <dd>{n.organizations.join(', ')}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {!original && (
                <p className={styles.sourceNote}>
                  {bn
                    ? 'মূল প্রকাশকের লিংক দেওয়া হয়েছে। পুরো প্রতিবেদন পড়তে উৎসে যান। প্রকাশকের ছবি উৎসের স্বীকৃতিসহ সংরক্ষণ করা হয়; অন্য ছবি প্রতীকী হিসেবে চিহ্নিত।'
                    : 'Read the full report at the linked source. Credited publisher photographs are stored locally with attribution; other images are labelled illustrative.'}
                </p>
              )}

              <div className={styles.actions}>
                {!original && n.source_url && (
                  <a href={n.source_url} target="_blank" rel="noopener" className={styles.primary}>
                    {bn ? 'মূল প্রকাশকের কাছে পড়ুন' : 'Read original at publisher'}
                    <ArrowUpRight size={16} aria-hidden />
                  </a>
                )}
                <a
                  className={styles.secondary}
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(siteUrl + '/news/' + n.slug)}`}
                  target="_blank"
                  rel="noopener"
                >
                  <Share2 size={15} aria-hidden />{bn ? 'শেয়ার' : 'Share'}
                </a>
                <Link href="/account" className={styles.secondary}>
                  <Bookmark size={15} aria-hidden />{bn ? 'সংরক্ষণ করুন' : 'Save'}
                </Link>
              </div>
              <Link href="/editorial-policy" className={styles.correction}>
                {bn ? 'সংশোধন জানান' : 'Report a correction'}
              </Link>
            </section>
          </div>

          <aside className={styles.side} aria-label={bn ? 'এক নজরে' : 'At a glance'}>
            <div className={styles.sideCard}>
              <h2 className={styles.sideTitle}>{bn ? 'এক নজরে' : 'At a glance'}</h2>
              <dl className={styles.sideList}>
                {n.publisher && (
                  <div>
                    <dt>{bn ? 'প্রকাশক' : 'Publisher'}</dt>
                    <dd>{n.publisher}</dd>
                  </div>
                )}
                {published && (
                  <div>
                    <dt>{original ? (bn ? 'প্রকাশিত' : 'Published') : (bn ? 'মূল প্রকাশের তারিখ' : 'Source publication date')}</dt>
                    <dd><time dateTime={published}>{fmtDate(published)}</time></dd>
                  </div>
                )}
                <div>
                  <dt>{bn ? 'সর্বশেষ যাচাই' : 'Last checked'}</dt>
                  <dd>{fmtDate(n.last_checked_at) || '—'}</dd>
                </div>
                {category && (
                  <div>
                    <dt>{bn ? 'বিষয়' : 'Category'}</dt>
                    <dd className="capitalize">{category}</dd>
                  </div>
                )}
                {district && (
                  <div>
                    <dt>{bn ? 'জেলা' : 'District'}</dt>
                    <dd className="capitalize">{district}</dd>
                  </div>
                )}
              </dl>
            </div>
            <div className={styles.policyCard}>
              <p>
                {bn
                  ? 'আমরা শুধু মূল উৎসের সঙ্গে যাচাই করা তথ্য প্রকাশ করি এবং প্রতিটি সংবাদে মূল প্রকাশকের লিংক দিই। প্রকাশকের ছবি স্বীকৃতিসহ দেখানো হয়; প্রতীকী ছবি আলাদা করে চিহ্নিত।'
                  : 'We publish verified summaries and link every story to its original publisher. Publisher photos are credited; illustrative images are labelled.'}
              </p>
              <Link href="/editorial-policy">
                {bn ? 'আমাদের সম্পাদকীয় নীতি' : 'Read our editorial policy'} <ArrowRight size={13} aria-hidden />
              </Link>
            </div>
          </aside>
        </div>

        <section className={styles.related} aria-label={bn ? 'সম্পর্কিত খবর' : 'Related news'}>
          <div className={styles.sectionHead}>
            <h2>{bn ? 'সম্পর্কিত খবর' : 'Related news'}</h2>
            <Link href="/news">{bn ? 'সব খবর' : 'All news'} <ArrowRight size={13} aria-hidden /></Link>
          </div>
          {related.length ? (
            <div className={styles.cardGrid}>
              {related.map((r: any) => <StoryCard key={r.id} story={r} lang={lang} />)}
            </div>
          ) : (
            <div className={styles.empty}>
              <p>{bn ? 'এই মুহূর্তে সম্পর্কিত কোনো খবর নেই।' : 'No related news available right now.'}</p>
            </div>
          )}
        </section>
      </div>
    </article>
  );
}
