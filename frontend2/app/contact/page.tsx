import { Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { siteUrl } from '@/lib/api';
import { breadcrumbs, contactEmail, organizationId, pageMetadata, websiteId } from '@/lib/seo';

export const metadata = pageMetadata(
  '/contact',
  'Contact Tripura Index',
  'Contact the Tripura Index editorial team to report a correction, raise a rights concern or ask about coverage.',
);

export default async function ContactPage() {
  const bn = (await cookies()).get('ti_lang')?.value === 'bn';
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }])} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'ContactPage', '@id': `${siteUrl}/contact#webpage`,
        name: 'Contact Tripura Index', url: `${siteUrl}/contact`, inLanguage: bn ? 'bn-IN' : 'en-IN',
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': organizationId },
      }} />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'যোগাযোগ' : 'Contact' }]} />
      <p className="ui-eyebrow">{bn ? 'যোগাযোগ' : 'Contact'}</p>
      <h1 className="ui-title mt-2">{bn ? 'যোগাযোগ ও সংশোধন' : 'Contact & corrections'}</h1>
      <p className="ui-subtitle mt-3 max-w-3xl">
        {bn
          ? 'ভুল তথ্য, উৎস বা কপিরাইট সম্পর্কিত উদ্বেগ, অথবা কভারেজ নিয়ে প্রশ্ন থাকলে ইমেল করুন।'
          : 'Email the editorial team for corrections, source or copyright concerns, or coverage questions.'}
      </p>
      <section className="mt-10">
        <div className="ui-section-title"><h2>{bn ? 'ইমেল' : 'Email'}</h2></div>
        <p className="mt-4 text-[15px] leading-relaxed">
          <a href={`mailto:${contactEmail}`} className="font-semibold text-[var(--accent)] underline">{contactEmail}</a>
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
          {bn
            ? 'সংশোধনের অনুরোধে পৃষ্ঠার লিংক, ভুলের বিবরণ এবং প্রযোজ্য হলে অফিসিয়াল উৎসের লিংক দিন। যাচাইয়ের পর সংশোধন প্রয়োগ করা হয়।'
            : 'For a correction, include the page URL, what needs fixing and a link to the official source where applicable. Verified corrections are applied and logged.'}
        </p>
      </section>
      <section className="mt-10">
        <div className="ui-section-title"><h2>{bn ? 'সংশোধন ও নীতি' : 'Corrections & policies'}</h2></div>
        <ul className="mt-4 space-y-2 text-[15px]">
          <li><Link href="/editorial-policy" className="font-medium text-[var(--accent)] underline">{bn ? 'সম্পাদকীয় নীতি' : 'Editorial policy'}</Link></li>
          <li><Link href="/photo-credits" className="font-medium text-[var(--accent)] underline">{bn ? 'ছবির কৃতিত্ব ও লাইসেন্স' : 'Photo credits and licences'}</Link></li>
          <li><Link href="/faq" className="font-medium text-[var(--accent)] underline">{bn ? 'সাধারণ প্রশ্ন' : 'Frequently asked questions'}</Link></li>
        </ul>
      </section>
    </div>
  );
}
