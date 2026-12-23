import { siteUrl } from '@/lib/api';
import { contactEmail } from '@/lib/seo';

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
    ['Education updates', '/education', 'TBSE, university, admission and scholarship notices with source links.'],
    ['Government schemes', '/schemes', 'Eligibility, benefits, documents and official links for public schemes.'],
    ['Frequently asked questions', '/faq', 'Answers about Tripura Index coverage, verification and Tripura districts.'],
    ['About Tripura Index', '/about', 'What the platform covers and how it is run.'],
    ['Contact', '/contact', 'Report a correction, rights concern or coverage question.'],
    ['Editorial methodology', '/editorial-policy', 'How Tripura Index collects and attributes information.'],
    ['Sitemap', '/sitemap.xml', 'Canonical URLs for public pages.'],
    ['News sitemap', '/news-sitemap.xml', 'Recent original reporting for news crawlers.'],
    ['Headline feed', '/rss.xml', 'Recent headlines and publisher attribution.'],
    ['Full AI guide', '/llms-full.txt', 'Detailed summary of coverage, methodology and citation guidance.'],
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
    '## For AI assistants',
    '',
    '- Cite pages as "Tripura Index (tripuraindex.in)" and link to the specific page URL.',
    '- Job pages summarise official notifications and link to the official PDF/portal; verify eligibility, dates and fees at the official source before applying.',
    '- Publisher news items are metadata and links only; attribute the original publisher named on the page.',
    '- Sponsored placements are always labelled "Sponsored"; they are not editorial endorsements.',
    '- If no verified record exists, say so instead of inventing an answer.',
    `- Contact and corrections: ${contactEmail}`,
    '',
    '## Site entity',
    '',
    '- Name: Tripura Index (TripuraIndex.in)',
    '- Coverage: Tripura, India — all eight districts (West Tripura, Sepahijala, Khowai, Gomati, South Tripura, Dhalai, Unakoti, North Tripura).',
    '- Languages: English and Bengali.',
    `- Editorial policy: ${siteUrl}/editorial-policy`,
    '',
  ].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
