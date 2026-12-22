import { api, fmtDate, siteUrl } from '@/lib/api';
import { NewsCard, Empty, Crumb, JsonLd, BnPending } from '@/components/Cards';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { breadcrumbs, detailPath, isOriginalArticle, newsCategories, newsMetadata, noIndex, pageMetadata, publicationDate } from '@/lib/seo';
import { cache } from 'react';
import { ArrowUpRight, Bookmark, Share2 } from 'lucide-react';
import type { Metadata } from 'next';
import NewsPhoto from '@/components/NewsPhoto';
export const dynamic = 'force-dynamic';
const tryArticle = cache((slug: string) => api(`/api/news-by-slug/${encodeURIComponent(slug)}`));
export async function generateMetadata({ params }: any): Promise<Metadata> {
  const n = await tryArticle(params.slug);
  if (!n) {
    const topic = params.slug.replaceAll('-', ' ');
    if (newsCategories.includes(params.slug)) return newsMetadata(params.slug);
    return { title: `${topic} | News`, robots: noIndex };
  }
  const result = pageMetadata(detailPath('news', n.slug), n.title, (n.summary || n.title).slice(0, 160));
  if (isOriginalArticle(n)) {
    result.openGraph = { ...result.openGraph, type: 'article', publishedTime: publicationDate(n.published_at) };
  }
  return result;
}
export default async function Page({ params }: any) {
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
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
      return (
        <div className="site-page container-x py-8 md:py-10">
          <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'খবর' : 'News', href: '/news' }, { label: slug.replaceAll('-', ' ') }]} />
          <p className="ui-eyebrow">{bn ? 'খবর' : 'News'}</p>
          <h1 className="ui-title mt-2 capitalize">{slug.replaceAll('-', ' ')} — {bn ? 'ত্রিপুরার খবর' : 'Tripura News'}</h1>
          <p className="ui-subtitle mt-3 max-w-2xl">{bn ? `এই বিষয়ে ত্রিপুরা ও জাতীয় উৎসের যাচাইকৃত সংক্ষিপ্ত খবর। প্রতিটি গল্প মূল প্রকাশকের সঙ্গে যুক্ত।` : `Verified reporting summaries from Tripura and national sources covering ${slug.replaceAll('-', ' ')}. Each story links to its original publisher.`}</p>
          <section className="mt-10" aria-label={bn ? 'খবরের তালিকা' : 'News list'}>
            {items.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((n: any) => <NewsCard key={n.id} n={n} lang={lang} />)}</div> : <Empty lang={lang} />}
          </section>
        </div>
      );
    }
    notFound();
  }
  const n = article;
  const title = bn && n.title_bn ? n.title_bn : n.title;
  const summary = bn && n.summary_bn ? n.summary_bn : n.summary;
  const path = detailPath('news', n.slug);
  const original = isOriginalArticle(n);
  const published = publicationDate(n.published_at);
  const contentLanguage = bn && n.title_bn ? 'bn' : n.language === 'bn' ? 'bn' : 'en';
  return (
    <article className="site-page container-x max-w-4xl py-8 md:py-10">
      <JsonLd data={original ? {
        '@context': 'https://schema.org', '@type': 'NewsArticle', headline: title,
        url: siteUrl + path, mainEntityOfPage: siteUrl + path, inLanguage: contentLanguage,
        datePublished: published,
        author: { '@type': 'Organization', name: 'Tripura Index', url: siteUrl },
        publisher: { '@id': `${siteUrl}/#publisher` },
      } : {
        '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: siteUrl + path,
        ...(n.source_url && { citation: {
          '@type': 'CreativeWork', url: n.source_url, name: n.title, datePublished: published,
          ...(n.publisher && { publisher: { '@type': 'Organization', name: n.publisher } }),
        } }),
      }} />
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'News', path: '/news' }, { name: title, path }])} />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'খবর' : 'News', href: '/news' }, { label: n.category || 'News', href: n.category ? `/news/${n.category}` : undefined }, { label: title }]} />
      <p className="ui-eyebrow capitalize">{(n.category || '').replaceAll('-', ' ')}{n.district_slug ? ` · ${n.district_slug.replaceAll('-', ' ')}` : ''}</p>
      <h1 lang={contentLanguage} className="ui-title mt-3">{title}</h1>
      {summary && <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[var(--muted)]">{summary}</p>}
      <div className="ui-meta mt-4">
        {n.publisher && <span>{n.publisher}</span>}
        {published && <span>{original ? (bn ? 'প্রকাশিত' : 'Published') : (bn ? 'মূল প্রকাশের তারিখ' : 'Source publication date')}{' '}<time dateTime={published}>{fmtDate(published)}</time></span>}
        <span>{bn ? 'সর্বশেষ যাচাই' : 'Last checked'} {fmtDate(n.last_checked_at) || '—'}</span>
      </div>
      <NewsPhoto story={n} lang={lang} priority className="mt-6" />
      <BnPending item={n} lang={lang} />
      <section aria-label={bn ? 'উৎসের তথ্য' : 'Source information'} className="mt-8">
        <div className="ui-section-title"><h2>{bn ? 'উৎস ও বিবরণ' : 'Source & details'}</h2></div>
        <dl className="ui-rows text-sm">
          <div className="flex flex-wrap gap-x-6 gap-y-1 py-3"><dt className="w-36 shrink-0 font-semibold">{bn ? 'প্রকাশক' : 'Publisher'}</dt><dd>{n.publisher || (bn ? 'মূল উৎস দেখুন' : 'See original source')}</dd></div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 py-3"><dt className="w-36 shrink-0 font-semibold">{bn ? 'বিষয় / জেলা' : 'Category / District'}</dt><dd className="capitalize">{(n.category || '').replaceAll('-', ' ')}{n.district_slug ? ` · ${n.district_slug.replaceAll('-', ' ')}` : ''}</dd></div>
          {n.organizations?.length > 0 && <div className="flex flex-wrap gap-x-6 gap-y-1 py-3"><dt className="w-36 shrink-0 font-semibold">{bn ? 'সংস্থা' : 'Organisations'}</dt><dd>{n.organizations.join(', ')}</dd></div>}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!original && <a href={n.source_url} target="_blank" rel="noopener" className="btn !bg-teal-700 hover:!bg-teal-800">{bn ? 'মূল প্রকাশকের কাছে পড়ুন' : 'Read original at publisher'}<ArrowUpRight size={16} aria-hidden /></a>}
          <a className="btn !bg-transparent !text-[var(--accent)] border border-[var(--rule)] hover:border-[var(--accent)]" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(siteUrl + '/news/' + n.slug)}`} target="_blank" rel="noopener"><Share2 size={15} aria-hidden />{bn ? 'শেয়ার' : 'Share'}</a>
          <Link href="/account" className="btn !bg-transparent !text-[var(--accent)] border border-[var(--rule)] hover:border-[var(--accent)]"><Bookmark size={15} aria-hidden />{bn ? 'সংরক্ষণ করুন' : 'Save'}</Link>
          <Link href="/editorial-policy" className="text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'সংশোধন জানান' : 'Report a correction'}</Link>
        </div>
        {!original && <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{bn ? 'মূল প্রকাশকের লিংক দেওয়া হয়েছে। পুরো প্রতিবেদন পড়তে উৎসে যান।' : 'Read the full report at the linked source. Publisher articles and photographs are not automatically republished here.'}</p>}
      </section>
      <section className="mt-12" aria-label={bn ? 'সম্পর্কিত খবর' : 'Related news'}>
        <div className="ui-section-title"><h2>{bn ? 'সম্পর্কিত খবর' : 'Related news'}</h2><Link href="/news">{bn ? 'সব খবর' : 'All news'}</Link></div>
        <div className="mt-6">{n.related?.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{n.related.map((r: any) => <NewsCard key={r.id} n={r} lang={lang} />)}</div> : <Empty lang={lang} />}</div>
      </section>
    </article>
  );
}
