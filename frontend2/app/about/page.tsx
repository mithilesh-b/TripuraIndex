import { Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { siteUrl } from '@/lib/api';
import { breadcrumbs, contactEmail, organizationId, pageMetadata, websiteId } from '@/lib/seo';

export const metadata = pageMetadata(
  '/about',
  'About Tripura Index',
  'Learn what Tripura Index covers, how its team verifies Tripura news and recruitment notices, and how to contact the editorial team.',
);

export default async function AboutPage() {
  const bn = (await cookies()).get('ti_lang')?.value === 'bn';
  const sections = [
    {
      heading: bn ? 'আমরা কী করি' : 'What we do',
      body: bn
        ? 'ট্রিপুরা ইনডেক্স ত্রিপুরার জন্য একটি দ্বিভাষিক (ইংরেজি ও বাংলা) তথ্য প্ল্যাটফর্ম। আমরা মূল উৎসের লিংকসহ সংবাদ শিরোনাম, সরকারি ও বেসরকারি নিয়োগ বিজ্ঞপ্তির সারসংক্ষেপ, নিয়োগ ক্যালেন্ডার, আটটি জেলার গাইড এবং পর্যটন তথ্য প্রকাশ করি।'
        : 'Tripura Index is a bilingual (English and Bengali) information platform for Tripura. We publish source-linked news headlines, interpreted government and private recruitment notices, a recruitment calendar, guides to all eight districts and tourism information.',
    },
    {
      heading: bn ? 'তথ্য যাচাই ও উৎস' : 'Verification and sources',
      body: bn
        ? 'সংবাদ শিরোনাম, তারিখ, প্রকাশক, মূল লিংক এবং যাচাইকৃত প্রকাশক-ছবি স্বীকৃতিসহ সংরক্ষণ করা হয়; পুরো প্রতিবেদনের লেখা কপি করা হয় না। চাকরির তথ্যে অফিসিয়াল বিজ্ঞপ্তি ও পিডিএফ অগ্রাধিকার পায়। বিজ্ঞপ্তিতে না থাকা তথ্য "অফিসিয়াল বিজ্ঞপ্তিতে উল্লেখ নেই" হিসেবে দেখানো হয়; কোনো মান অনুমান করা হয় না।'
        : 'News stores the headline, date, publisher attribution, a link to the original report and, when available, a validated featured publisher photo with credit; full article text is not copied. Recruitment facts prioritise official notices and PDFs. Missing fields are displayed as "Not specified in official notification" — values are never invented.',
    },
    {
      heading: bn ? 'স্বচ্ছতা' : 'Transparency',
      body: bn
        ? 'সব বিজ্ঞাপন "স্পনসরড" হিসেবে চিহ্নিত এবং প্রকাশের আগে যাচাই করা হয়। এটি কোনো সরকারি ওয়েবসাইট নয়; আবেদন, ফি ও যোগ্যতার চূড়ান্ত তথ্যের জন্য অফিসিয়াল বিজ্ঞপ্তি বা পোর্টাল দেখুন।'
        : 'All advertisements are labelled "Sponsored" and reviewed before publishing. Tripura Index is not a government website; always confirm applications, fees and eligibility in the official notification or portal.',
    },
  ];
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }])} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'AboutPage', '@id': `${siteUrl}/about#webpage`,
        name: 'About Tripura Index', url: `${siteUrl}/about`, inLanguage: bn ? 'bn-IN' : 'en-IN',
        isPartOf: { '@id': websiteId }, mainEntity: { '@id': organizationId },
      }} />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'আমাদের সম্পর্কে' : 'About' }]} />
      <p className="ui-eyebrow">{bn ? 'আমাদের সম্পর্কে' : 'About us'}</p>
      <h1 className="ui-title mt-2">{bn ? 'ট্রিপুরা ইনডেক্স সম্পর্কে' : 'About Tripura Index'}</h1>
      <p className="ui-subtitle mt-3 max-w-3xl">
        {bn
          ? 'ত্রিপুরার মানুষের জন্য যাচাইকৃত, উৎস-সংযুক্ত ও দ্রুত তথ্য — চাকরি, সংবাদ, জেলা ও পর্যটন।'
          : 'Verified, source-linked and fast information for Tripura — jobs, news, districts and travel.'}
      </p>
      {sections.map(section => (
        <section key={section.heading} className="mt-10">
          <div className="ui-section-title"><h2>{section.heading}</h2></div>
          <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-[var(--muted)]">{section.body}</p>
        </section>
      ))}
      <section className="mt-10">
        <div className="ui-section-title"><h2>{bn ? 'আরও জানুন' : 'Learn more'}</h2></div>
        <ul className="mt-4 space-y-2 text-[15px]">
          <li><Link href="/editorial-policy" className="font-medium text-[var(--accent)] underline">{bn ? 'সম্পাদকীয় নীতি ও উৎস পদ্ধতি' : 'Editorial policy and source methodology'}</Link></li>
          <li><Link href="/faq" className="font-medium text-[var(--accent)] underline">{bn ? 'সাধারণ প্রশ্ন' : 'Frequently asked questions'}</Link></li>
          <li><Link href="/contact" className="font-medium text-[var(--accent)] underline">{bn ? 'যোগাযোগ ও সংশোধন' : 'Contact and corrections'}</Link></li>
          <li><a href={`mailto:${contactEmail}`} className="font-medium text-[var(--accent)] underline">{contactEmail}</a></li>
        </ul>
      </section>
    </div>
  );
}
