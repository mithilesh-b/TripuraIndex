import JobsListing from '@/components/JobsListing';
import { JOB_FILTER_CATEGORIES } from '@/lib/job-categories';
import { pageMetadata, type SearchParams } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export function generateMetadata({ searchParams = {} }: { searchParams?: SearchParams }) {
  const category = JOB_FILTER_CATEGORIES.find(item => item.id === searchParams.category);
  const extraFilters = ['q', 'district', 'type', 'qualification', 'active', 'closing'].some(key => searchParams[key]);
  const page = typeof searchParams.page === 'string' ? Number(searchParams.page) : 1;
  const paginated = Number.isSafeInteger(page) && page > 1;
  const query = new URLSearchParams();
  if (category) query.set('category', category.id);
  if (paginated && !extraFilters) query.set('page', String(page));
  const title = category?.title || 'Tripura Jobs and Recruitment';
  const description = category
    ? `Find ${category.title.toLowerCase()} notices, dates and source links. ${category.description}.`
    : 'Browse state and central government jobs, private openings, admit cards and results, with application deadlines and source links.';
  return pageMetadata(`/jobs${query.size ? `?${query}` : ''}`, title, description, !extraFilters && (!searchParams.category || Boolean(category)));
}

export default function Page({ searchParams }: any) {
  return <JobsListing searchParams={searchParams} />;
}
