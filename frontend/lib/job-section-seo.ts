import { siteUrl } from './api';
import type { JOB_SECTIONS } from './job-categories';
import { pageMetadata, type SearchParams } from './seo';

type JobSection = typeof JOB_SECTIONS[number];

export function jobSectionMetadata(section: JobSection, searchParams: SearchParams = {}) {
  const extraFilters = ['q', 'district', 'type', 'qualification', 'active', 'closing', 'category']
    .some(key => Boolean(searchParams[key]));
  const description = 'description' in section ? section.description : '';
  const result = pageMetadata(section.path, section.title, description, !extraFilters);
  const parsedPage = Number.parseInt(typeof searchParams.page === 'string' ? searchParams.page : '1', 10);
  if (Number.isSafeInteger(parsedPage) && parsedPage > 1) {
    result.alternates = { ...result.alternates, canonical: `${siteUrl}${section.path}?page=${parsedPage}` };
  }
  return result;
}
