import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/api';

const aiAndSearchBots = [
  'Googlebot',
  'Googlebot-News',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Applebot',
  'Applebot-Extended',
  'Google-Extended',
  'CCBot',
  'Amazonbot',
  'Meta-ExternalAgent',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/admin/', '/account', '/auth/', '/search', '/go/'],
      },
      ...aiAndSearchBots.map(userAgent => ({
        userAgent,
        allow: '/',
        disallow: ['/api/', '/admin/', '/account', '/auth/', '/search', '/go/'],
      })),
    ],
    sitemap: [`${siteUrl}/sitemap.xml`, `${siteUrl}/news-sitemap.xml`],
  };
}
