import type { Metadata } from 'next';
import { siteUrl } from './api';

export const publicPages = [
  '/', '/news', '/jobs', '/jobs/government', '/jobs/private', '/jobs/apprenticeships',
  '/recruitment-calendar', '/districts', '/tourism', '/explore-tripura', '/education',
  '/schemes', '/advertisements', '/advertise', '/editorial-policy', '/photo-credits',
] as const;

export const noIndex = { index: false, follow: true } as const;
export const socialImage = {
  url: '/opengraph-image.png', width: 1200, height: 630,
  alt: 'Tripura Index. News, jobs and travel across Tripura.',
};
export type SearchParams = Record<string, string | string[] | undefined>;
export const newsCategories = [
  'politics', 'education', 'employment', 'business', 'economy', 'public-safety',
  'sports', 'culture', 'tourism', 'infrastructure', 'health', 'environment',
  'technology', 'local-events', 'public-announcements',
];

export function newsMetadata(category: string, index = true) {
  const topic = category.replaceAll('-', ' ');
  return category
    ? pageMetadata(`/news?category=${category}`, `Tripura News on ${topic}`, `Browse recent Tripura headlines on ${topic} with original source links.`, index)
    : pageMetadata('/news', 'Latest Tripura News', 'Browse Tripura headlines by category and district. Follow the source links for the original reports.', index);
}

export function pageMetadata(path: string, title: string, description: string, index = true): Metadata {
  const url = `${siteUrl}${path}`;
  return {
    title, description, alternates: {
      canonical: url, types: { 'application/rss+xml': [{ url: '/rss.xml', title: 'Tripura Index headlines' }] },
    },
    openGraph: { title, description, url, siteName: 'Tripura Index', type: 'website', images: [socialImage] },
    twitter: { card: 'summary_large_image', title, description, images: [socialImage] },
    ...(index ? {} : { robots: noIndex }),
  };
}

export function publicSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && /^[\p{L}\p{M}\p{N}_-]+$/u.test(slug);
}

export function detailPath(section: string, slug: string) {
  return `/${section}/${encodeURIComponent(slug)}`;
}

export function publicationDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return;
  const time = Date.parse(value);
  if (Number.isFinite(time) && time <= Date.now()) return new Date(time).toISOString();
}

export function isOriginalArticle(story: {
  slug: string; publisher?: string; source_id?: string | null; source_url?: string; summary?: string;
}) {
  if (story.source_id || story.publisher?.trim().toLowerCase() !== 'tripura index' || !story.summary?.trim()) return false;
  try {
    const expected = new URL(detailPath('news', story.slug), siteUrl);
    const source = new URL(story.source_url || '');
    return source.origin === expected.origin && source.pathname === expected.pathname;
  } catch {
    return false;
  }
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: `${siteUrl}${path}`,
    })),
  };
}
