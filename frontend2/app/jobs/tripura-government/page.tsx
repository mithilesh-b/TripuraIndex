import JobsListing from '@/components/JobsListing';
import { JOB_SECTIONS } from '@/lib/job-categories';
import { jobSectionMetadata } from '@/lib/job-section-seo';
import type { SearchParams } from '@/lib/seo';

export const dynamic = 'force-dynamic';
const section = JOB_SECTIONS.find(item => item.id === 'tripura-government')!;

export async function generateMetadata(props: { searchParams?: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  return jobSectionMetadata(section, searchParams);
}

export default async function Page(props: { searchParams?: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  return <JobsListing searchParams={searchParams} lockedCategory="tripura-government" sectionId="tripura-government" basePath="/jobs/tripura-government" />;
}
