import { Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { breadcrumbs, faqPage, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/faq',
  'Tripura Index FAQ',
  'Answers about Tripura Index coverage, verification, Tripura districts, recruitment deadlines and sponsored listings.',
);

export default async function FaqPage() {
  const bn = (await cookies()).get('ti_lang')?.value === 'bn';
  const faqs = bn ? [
    {
      question: 'ট্রিপুরা ইনডেক্স কী?',
      answer: 'ট্রিপুরা ইনডেক্স ত্রিপুরার জন্য একটি দ্বিভাষিক তথ্য প্ল্যাটফর্ম যা মূল উৎসের লিংকসহ সংবাদ শিরোনাম, নিয়োগ বিজ্ঞপ্তি, নিয়োগ ক্যালেন্ডার, জেলা গাইড ও পর্যটন তথ্য একত্র করে।',
    },
    {
      question: 'ত্রিপুরার কোন কোন জেলা কভার করা হয়?',
      answer: 'আটটি জেলা কভার করা হয়: পশ্চিম ত্রিপুরা (আগরতলা), সিপাহীজলা, খোয়াই, গোমতী, দক্ষিণ ত্রিপুরা, ধলাই, উনকোটি ও উত্তর ত্রিপুরা।',
    },
    {
      question: 'সংবাদ ও চাকরির তথ্য কীভাবে যাচাই করা হয়?',
      answer: 'সংবাদ শিরোনাম, তারিখ, প্রকাশক ও মূল লিংক হিসেবে রাখা হয়; পুরো প্রতিবেদন কপি করা হয় না। চাকরির তথ্য অফিসিয়াল বিজ্ঞপ্তি ও পিডিএফ থেকে নেওয়া হয়; না থাকা তথ্য "অফিসিয়াল বিজ্ঞপ্তিতে উল্লেখ নেই" হিসেবে দেখানো হয়।',
    },
    {
      question: 'ত্রিপুরার সরকারি চাকরির বিজ্ঞপ্তি ও শেষ তারিখ কোথায় পাব?',
      answer: 'সরকারি ও বেসরকারি নিয়োগ বিজ্ঞপ্তি /jobs পেজে এবং আবেদনের সময়সীমা /recruitment-calendar পেজে দেখানো হয়।',
    },
    {
      question: 'চাকরির পেজে দেওয়া তারিখ ও যোগ্যতা কি চূড়ান্ত?',
      answer: 'না। পেজগুলো অফিসিয়াল বিজ্ঞপ্তির সারসংক্ষেপ দেয়। আবেদনের আগে অফিসিয়াল পিডিএফ বা পোর্টালে তারিখ, ফি ও যোগ্যতা যাচাই করুন; ট্রিপুরা ইনডেক্স নিয়োগকারী কর্তৃপক্ষ নয়।',
    },
    {
      question: 'ট্রিপুরা ইনডেক্সে কি বিজ্ঞাপন থাকে?',
      answer: 'হ্যাঁ, সীমিত সংখ্যক অর্থপ্রদত্ত বিজ্ঞাপন থাকে যা সবসময় "স্পনসরড" হিসেবে চিহ্নিত এবং প্রকাশের আগে যাচাই করা হয়। এগুলো সম্পাদকীয় মতামত নয়।',
    },
    {
      question: 'ভুল তথ্য বা সংশোধনের জন্য কীভাবে যোগাযোগ করব?',
      answer: 'পৃষ্ঠার লিংক ও সংশোধনের বিবরণসহ contact@tripuraindex.in ইমেল করুন অথবা /contact পেজের নির্দেশনা অনুসরণ করুন।',
    },
  ] : [
    {
      question: 'What is Tripura Index?',
      answer: 'Tripura Index is a bilingual information platform for Tripura that brings together source-linked news headlines, recruitment notices, a recruitment calendar, district guides and tourism information.',
    },
    {
      question: 'Which districts of Tripura are covered?',
      answer: 'All eight districts are covered: West Tripura (Agartala), Sepahijala, Khowai, Gomati, South Tripura, Dhalai, Unakoti and North Tripura.',
    },
    {
      question: 'How are news and recruitment notices verified?',
      answer: 'News is stored as headline, date, publisher attribution and a link to the original report; full publisher articles are not copied. Recruitment facts come from official notices and PDFs, and missing fields are shown as "Not specified in official notification."',
    },
    {
      question: 'Where can I find Tripura government job notices and deadlines?',
      answer: 'Government and private recruitment notices are listed on the /jobs page, and application windows and deadlines are shown on the /recruitment-calendar page.',
    },
    {
      question: 'Are the dates and eligibility on job pages final?',
      answer: 'No. Job pages summarise official notices. Confirm dates, fees and eligibility in the official PDF or portal before applying; Tripura Index is not the recruiting authority.',
    },
    {
      question: 'Does Tripura Index publish sponsored content?',
      answer: 'Yes, limited paid listings are always labelled "Sponsored" and reviewed before publishing. They are not editorial endorsements.',
    },
    {
      question: 'How do I report a correction?',
      answer: 'Email contact@tripuraindex.in with the page URL and details of the correction, or follow the guidance on the /contact page.',
    },
  ];
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'FAQ', path: '/faq' }])} />
      <JsonLd data={faqPage(faqs)} />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'সাধারণ প্রশ্ন' : 'FAQ' }]} />
      <p className="ui-eyebrow">{bn ? 'সাধারণ প্রশ্ন' : 'FAQ'}</p>
      <h1 className="ui-title mt-2">{bn ? 'সাধারণ প্রশ্ন' : 'Frequently asked questions'}</h1>
      <p className="ui-subtitle mt-3 max-w-3xl">
        {bn
          ? 'ট্রিপুরা ইনডেক্স, তথ্য যাচাই, জেলা কভারেজ ও যোগাযোগ সম্পর্কে সাধারণ উত্তর।'
          : 'Quick answers about Tripura Index, verification, district coverage and corrections.'}
      </p>
      <section className="mt-10" aria-label={bn ? 'প্রশ্ন ও উত্তর' : 'Questions and answers'}>
        <div className="ui-rows">
          {faqs.map(item => (
            <article key={item.question} className="py-5">
              <h2 className="text-[16px] font-semibold leading-snug">{item.question}</h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
      <p className="mt-8 text-sm text-[var(--muted)]">
        <Link href="/about" className="font-medium text-[var(--accent)] underline">{bn ? 'আমাদের সম্পর্কে' : 'About Tripura Index'}</Link>
        {' · '}
        <Link href="/contact" className="font-medium text-[var(--accent)] underline">{bn ? 'যোগাযোগ' : 'Contact'}</Link>
        {' · '}
        <Link href="/editorial-policy" className="font-medium text-[var(--accent)] underline">{bn ? 'সম্পাদকীয় নীতি' : 'Editorial policy'}</Link>
      </p>
    </div>
  );
}
