import { api, siteUrl } from '@/lib/api';
import { detailPath, newsCategories, publicPages, publicSlug } from '@/lib/seo';
import { escapeXml, sitemapResponse } from '@/lib/sitemap';
import { JOB_FILTER_CATEGORIES } from '@/lib/job-categories';
import { NEWS_SECTIONS } from '@/lib/news-sections';

export const dynamic = 'force-dynamic';

export async function GET() {
  const index = await api('/api/sitemap-data');
  const sections = [
    ['news', 'news'], ['jobs', 'jobs'], ['districts', 'districts'], ['ads', 'advertisements'],
  ] as const;
  if (!sections.every(([key]) => Array.isArray(index?.[key]))) {
    return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '60' } });
  }

  const paths = new Set<string>(publicPages);
  paths.add('/tourism?lang=bn');
  for (const category of newsCategories) paths.add(`/news?category=${category}`);
  for (const section of NEWS_SECTIONS) paths.add(section.path);
  for (const category of JOB_FILTER_CATEGORIES) paths.add(`/jobs?category=${category.id}`);

  for (const [key, section] of sections) {
    for (const slug of index[key]) {
      if (publicSlug(slug)) paths.add(detailPath(section, slug));
    }
  }

  const entries = Array.from(paths, path => `<url><loc>${escapeXml(siteUrl + path)}</loc></url>`);
  return sitemapResponse(entries);
}
