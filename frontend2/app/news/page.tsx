import { siteUrl } from '@/lib/api';
import NewsListing from '@/components/NewsListing';
import { newsCategories, newsMetadata, type SearchParams } from '@/lib/seo';
import { getNewsSection } from '@/lib/news-sections';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export async function generateMetadata(props: { searchParams?: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  const category = typeof searchParams.category === 'string' && newsCategories.includes(searchParams.category) ? searchParams.category : '';
  const index = !searchParams.q && !searchParams.district && (!searchParams.category || Boolean(category));
  const result = newsMetadata(category, index);
  const parsedPage = Number.parseInt(typeof searchParams.page === 'string' ? searchParams.page : '1', 10);
  if (Number.isSafeInteger(parsedPage) && parsedPage > 1) {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    params.set('page', String(parsedPage));
    result.alternates = { ...result.alternates, canonical: `${siteUrl}/news?${params}` };
  }
  return result;
}

export default async function Page(props: { searchParams?: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  const requested = typeof searchParams.section === 'string' ? searchParams.section : '';
  if (requested && getNewsSection(requested)) redirect(`/news/${requested}`);
  return <NewsListing searchParams={searchParams} />;
}
