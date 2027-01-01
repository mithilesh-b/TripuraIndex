import { siteUrl } from './api';
import { newsCategories, pageMetadata, type SearchParams } from './seo';

export const NEWS_SECTIONS = [
  {
    id: 'local',
    path: '/news/local',
    short: 'Local News',
    shortBn: 'স্থানীয় খবর',
    title: 'Tripura Local News',
    titleBn: 'ত্রিপুরার স্থানীয় খবর',
    kicker: 'Tripura / Local',
    kickerBn: 'ত্রিপুরা / স্থানীয়',
    description: 'Latest local headlines from Tripura with publisher attribution and links to the original reports.',
    descriptionBn: 'ত্রিপুরার সাম্প্রতিক স্থানীয় খবরের শিরোনাম, উৎস ও মূল প্রতিবেদনের লিংক।',
  },
  {
    id: 'north-east',
    path: '/news/north-east',
    short: 'North East News',
    shortBn: 'উত্তর পূর্বাঞ্চল',
    title: 'North East News',
    titleBn: 'উত্তর পূর্বাঞ্চলের খবর',
    kicker: 'Region / North East',
    kickerBn: 'অঞ্চল / উত্তর পূর্বাঞ্চল',
    description: 'Headlines from across North East India with original publisher attribution and source links.',
    descriptionBn: 'উত্তর পূর্ব ভারতের সাম্প্রতিক খবরের শিরোনাম, উৎস ও মূল প্রতিবেদনের লিংক।',
  },
  {
    id: 'national',
    path: '/news/national',
    short: 'National News',
    shortBn: 'জাতীয় খবর',
    title: 'National News',
    titleBn: 'জাতীয় খবর',
    kicker: 'India / National',
    kickerBn: 'ভারত / জাতীয়',
    description: 'National headlines from India with original publisher attribution and source links.',
    descriptionBn: 'ভারতের জাতীয় খবরের শিরোনাম, উৎস ও মূল প্রতিবেদনের লিংক।',
  },
  {
    id: 'top',
    path: '/news/top',
    short: 'Top News',
    shortBn: 'শীর্ষ খবর',
    title: 'Top News',
    titleBn: 'শীর্ষ খবর',
    kicker: 'Featured / Top News',
    kickerBn: 'নির্বাচিত / শীর্ষ খবর',
    description: 'Top and featured stories selected by the original publishers, with attribution and links to full reports.',
    descriptionBn: 'মূল প্রকাশকের নির্বাচিত শীর্ষ ও গুরুত্বপূর্ণ খবরের শিরোনাম, উৎস ও মূল প্রতিবেদনের লিংক।',
  },
] as const;

export type NewsSectionId = typeof NEWS_SECTIONS[number]['id'];

export function getNewsSection(id: string | undefined | null) {
  return NEWS_SECTIONS.find(section => section.id === id);
}

export function newsSectionMetadata(section: (typeof NEWS_SECTIONS)[number], searchParams: SearchParams = {}) {
  const value = (key: string) => typeof searchParams[key] === 'string' ? searchParams[key] as string : '';
  const category = value('category');
  const knownCategory = newsCategories.includes(category) ? category : '';
  const extraFilters = Boolean(value('q') || value('district') || (category && !knownCategory));
  const index = !extraFilters;
  const result = pageMetadata(section.path, section.title, section.description, index);
  const parsedPage = Number.parseInt(value('page') || '1', 10);
  if (Number.isSafeInteger(parsedPage) && parsedPage > 1) {
    const params = new URLSearchParams();
    if (knownCategory) params.set('category', knownCategory);
    params.set('page', String(parsedPage));
    result.alternates = { ...result.alternates, canonical: `${siteUrl}${section.path}?${params}` };
  } else if (knownCategory) {
    result.alternates = { ...result.alternates, canonical: `${siteUrl}${section.path}?category=${knownCategory}` };
  }
  return result;
}
