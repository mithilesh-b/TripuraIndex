import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/api';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: ['*', 'OAI-SearchBot'], allow: '/', disallow: ['/api/'] },
    sitemap: [`${siteUrl}/sitemap.xml`, `${siteUrl}/news-sitemap.xml`],
  };
}
