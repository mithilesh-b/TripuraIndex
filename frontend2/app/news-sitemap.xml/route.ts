import { api, siteUrl } from '@/lib/api';
import { detailPath, isOriginalArticle, publicationDate, publicSlug } from '@/lib/seo';
import { escapeXml, sitemapResponse } from '@/lib/sitemap';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await api('/api/news-sitemap-data');
  if (!Array.isArray(result?.items)) {
    return new Response('News sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '60' } });
  }

  const cutoff = Date.now() - 2 * 24 * 60 * 60 * 1000;
  const items: string[] = [];
  for (const article of result.items) {
    if (!publicSlug(article.slug) || typeof article.title !== 'string' || !article.title.trim() || !isOriginalArticle(article)) continue;
    if (article.language !== 'bn' && article.language !== 'en') continue;
    const published = publicationDate(article.published_at);
    if (!published || Date.parse(published) < cutoff) continue;
    const url = escapeXml(siteUrl + detailPath('news', article.slug));
    items.push(`<url><loc>${url}</loc><news:news><news:publication><news:name>Tripura Index</news:name><news:language>${article.language}</news:language></news:publication><news:publication_date>${published}</news:publication_date><news:title>${escapeXml(article.title)}</news:title></news:news></url>`);
  }
  return sitemapResponse(items, true);
}
