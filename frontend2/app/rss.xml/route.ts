import { api, siteUrl } from '@/lib/api';
import { detailPath, publicationDate, publicSlug } from '@/lib/seo';
import { escapeXml } from '@/lib/sitemap';

export const dynamic = 'force-dynamic';

export async function GET() {
  const feed = await api('/api/news?limit=30');
  if (!Array.isArray(feed?.items)) {
    return new Response('News feed temporarily unavailable', { status: 503, headers: { 'Retry-After': '60' } });
  }
  const newsUrl = escapeXml(`${siteUrl}/news`);
  const items: string[] = [];
  for (const story of feed.items) {
    if (!publicSlug(story.slug) || typeof story.title !== 'string' || !story.title.trim()) continue;
    const url = escapeXml(siteUrl + detailPath('news', story.slug));
    const date = publicationDate(story.published_at);
    const source = typeof story.publisher === 'string' && story.publisher.trim();
    items.push([
      '<item>',
      `<title>${escapeXml(story.title)}</title><link>${url}</link><guid>${url}</guid>`,
      source ? `<description>${escapeXml(`Publisher: ${escapeXml(source)}`)}</description>` : '',
      date ? `<pubDate>${new Date(date).toUTCString()}</pubDate>` : '',
      '</item>',
    ].join(''));
  }
  const channel = [
    '<title>Tripura Index Headlines</title>',
    `<link>${newsUrl}</link>`,
    '<description>Recent Tripura headlines with links to the original publishers.</description>',
    `<atom:link href="${escapeXml(siteUrl)}/rss.xml" rel="self" type="application/rss+xml"/>`,
    ...items,
  ].join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>${channel}</channel></rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=60' } },
  );
}
