import NewsListing from '@/components/NewsListing';
import { NEWS_SECTIONS, newsSectionMetadata } from '@/lib/news-sections';
import type { SearchParams } from '@/lib/seo';

export const dynamic = 'force-dynamic';
const section = NEWS_SECTIONS.find(item => item.id === 'north-east')!;

export async function generateMetadata(props: { searchParams?: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  return newsSectionMetadata(section, searchParams);
}

export default async function Page(props: { searchParams?: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  return <NewsListing searchParams={searchParams} section="north-east" />;
}
