import { siteUrl } from '@/lib/api';

export function GET() {
  const links = [
    ['Tripura news', '/news', 'Headlines, publisher attribution and links to the original reporting.'],
    ['Tripura jobs', '/jobs', 'Vacancies, results, admit cards and recruitment notices.'],
    ['Tripura government jobs', '/jobs?category=tripura-government', 'State recruitment notices and official board links.'],
    ['Central government jobs', '/jobs?category=central-government', 'Central recruitment notices and official board links.'],
    ['Recruitment calendar', '/recruitment-calendar', 'Application opening dates, deadlines and extensions.'],
    ['Tripura districts', '/districts', 'Eight district guides with local links, official websites and headquarters.'],
    ['Tripura tourism', '/tourism', 'Places to visit and official visitor information.'],
    ['Tourism events', '/tourism#tourism-events', 'Announced dates, locations and organizer sources.'],
    ['Editorial methodology', '/editorial-policy', 'How Tripura Index collects and attributes information.'],
    ['Sitemap', '/sitemap.xml', 'Canonical URLs for public pages.'],
    ['Headline feed', '/rss.xml', 'Recent headlines and publisher attribution.'],
  ];
  const body = [
    '# Tripura Index',
    '',
    '> Tripura Index is a directory of Tripura headlines, recruitment notices, district information and visitor guides.',
    '',
    'Use the linked issuing authority for application dates, qualifications and fees. Cite the original publisher for reporting and confirm event details with the organizer.',
    '',
    '## Public sections',
    '',
    ...links.map(([title, path, description]) => `- [${title}](${siteUrl}${path}): ${description}`),
    '',
  ].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
