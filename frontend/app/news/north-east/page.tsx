import NewsListing from '@/components/NewsListing';
import { NEWS_SECTIONS, newsSectionMetadata } from '@/lib/news-sections';
import type { SearchParams } from '@/lib/seo';

export const dynamic = 'force-dynamic';
const section = NEWS_SECTIONS.find(item => item.id === 'north-east')!;

export function generateMetadata({ searchParams = {} }: { searchParams?: SearchParams }) {
  return newsSectionMetadata(section, searchParams);
}

export default function Page({ searchParams = {} }: { searchParams?: SearchParams }) {
  return <NewsListing searchParams={searchParams} section="north-east" />;
}
