import type { Metadata } from 'next';
import { siteUrl } from './api';

export const publicPages = [
  '/', '/about', '/contact', '/faq',
  '/news', '/news/local', '/news/north-east', '/news/national', '/news/top',
  '/jobs', '/jobs/tripura-government', '/jobs/tripura-private', '/jobs/central-government',
  '/jobs/government', '/jobs/private', '/jobs/apprenticeships',
  '/recruitment-calendar', '/districts', '/tourism', '/explore-tripura', '/education',
  '/schemes', '/advertisements', '/advertise', '/editorial-policy', '/photo-credits', '/privacy',
] as const;

export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'contact@tripuraindex.in';
export const socialProfiles = (process.env.NEXT_PUBLIC_SOCIAL_PROFILES || '')
  .split(',').map(value => value.trim()).filter(Boolean);
export const organizationId = `${siteUrl}/#organization`;
export const websiteId = `${siteUrl}/#website`;

export function absoluteUrl(path: string) {
  return path.startsWith('http://') || path.startsWith('https://') ? path : `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Site-wide Organization + WebSite graph, rendered once in the root layout. */
export function siteGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: 'Tripura Index',
        alternateName: ['TripuraIndex', 'TripuraIndex.in', 'ট্রিপুরাইনডেক্স'],
        url: `${siteUrl}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${siteUrl}/icon.svg`,
          width: 230,
          height: 170,
        },
        email: contactEmail,
        description: 'Bilingual Tripura news directory, government recruitment notices, district guides and tourism information with source links.',
        areaServed: { '@type': 'AdministrativeArea', name: 'Tripura, India' },
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Agartala',
          addressRegion: 'Tripura',
          addressCountry: 'IN',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'editorial',
          email: contactEmail,
          areaServed: 'IN',
          availableLanguage: ['en', 'bn'],
        },
        knowsAbout: [
          'Tripura government jobs', 'TPSC recruitment', 'JRBT recruitment',
          'Tripura news', 'Tripura districts', 'Tripura tourism',
        ],
        ...(socialProfiles.length ? { sameAs: socialProfiles } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${siteUrl}/`,
        name: 'Tripura Index',
        alternateName: 'TripuraIndex.in',
        inLanguage: ['en-IN', 'bn-IN'],
        publisher: { '@id': organizationId },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${siteUrl}/search?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

export function faqPage(items: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}

export function collectionPage({
  name, description, path, items, language = 'en-IN',
}: {
  name: string; description: string; path: string;
  items: { name: string; url?: string; description?: string }[];
  language?: string;
}) {
  const pageUrl = absoluteUrl(path);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: pageUrl,
    inLanguage: language,
    isPartOf: { '@id': websiteId },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Thing',
          name: item.name,
          ...(item.url ? { url: absoluteUrl(item.url) } : {}),
          ...(item.description ? { description: item.description } : {}),
        },
      })),
    },
  };
}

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
      canonical: url,
      types: { 'application/rss+xml': [{ url: '/rss.xml', title: 'Tripura Index headlines' }] },
    },
    openGraph: {
      title, description, url, siteName: 'Tripura Index', type: 'website',
      locale: 'en_IN', alternateLocale: ['bn_IN'], images: [socialImage],
    },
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
