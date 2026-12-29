import { api, siteUrl } from '@/lib/api';
import Link from 'next/link';
import { Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import RotateCcwIcon from '@hugeicons/core-free-icons/RotateCcwIcon';
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import DistrictMap from '@/components/DistrictMap';
import Icon from '@/components/Icon';
import { breadcrumbs, faqPage, pageMetadata } from '@/lib/seo';
import styles from './districts.module.css';

export const dynamic = 'force-dynamic';
export const metadata = pageMetadata(
  '/districts',
  'Explore Tripura Districts',
  'Find maps, local news, recruitment notices and district headquarters for West Tripura, Sepahijala, Gomati, South Tripura, Khowai, Dhalai, Unakoti and North Tripura.',
);

export default async function Page() {
  const D = (await api('/api/districts')) || [];
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const totalJobs = D.reduce((a: number, d: any) => a + (d.jobs_count || 0), 0);
  const faqs = [
    {
      question: bn ? 'ত্রিপুরায় সর্বশেষ চাকরি কী কী?' : 'What are the latest jobs in Tripura?',
      answer: bn
        ? `বর্তমানে আটটি জেলায় মোট ${totalJobs}টি জেলা-নির্ধারিত প্রকাশিত বিজ্ঞপ্তি আছে (রাজ্যব্যাপী বিজ্ঞপ্তি জেলা গণনায় ধরা হয়নি)।`
        : `There are currently ${totalJobs} district-assigned published vacancies across the eight districts (statewide notices excluded from district counts).`,
    },
    {
      question: bn ? 'আগরতলা কোন জেলায়?' : 'Which district is Agartala in?',
      answer: bn
        ? 'আগরতলা পশ্চিম ত্রিপুরা জেলার সদর দপ্তর।'
        : 'Agartala is the headquarters of West Tripura district.',
    },
  ];
  return (
    <div lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Districts', path: '/districts' }])} />
        <JsonLd data={faqPage(faqs)} />
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Tripura Districts',
            itemListElement: D.map((d: any, i: number) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: d.name,
              url: `${siteUrl}/districts/${d.slug}`,
            })),
          }}
        />
        <Crumb
          items={[
            { label: bn ? 'হোম' : 'Home', href: '/' },
            { label: bn ? 'জেলা' : 'Districts' },
          ]}
        />
        <header>
          <span className={styles.kicker}>{bn ? 'জেলাসমূহ' : 'Districts'}</span>
          <div className={styles.mastheadRow}>
            <div className={styles.mastheadCopy}>
              <h1 className={styles.title}>{bn ? 'ত্রিপুরার জেলাসমূহ' : 'Explore Tripura Districts'}</h1>
              <p className={styles.subtitle}>
                {bn
                  ? 'মানচিত্রে একটি জেলা নির্বাচন করুন — তার সর্বশেষ যাচাইকৃত খবর, চাকরি, শিক্ষা ও বিজ্ঞাপন ড্যাশবোর্ডে দেখাবে।'
                  : 'Select a district on the map to open its dashboard with verified news, jobs, education and advertisements.'}
              </p>
            </div>
            <Link href="/explore-tripura" className={styles.mastheadLink}>
              {bn ? 'উন্নত মানচিত্র খুলুন' : 'Open advanced Tripura map'}<Icon icon={ArrowRight01Icon} size={14} />
            </Link>
          </div>
        </header>

        <section className={styles.mapSection} aria-label={bn ? 'জেলা মানচিত্র ও তালিকা' : 'District map and list'}>
          <div className={styles.mapGrid}>
            <div className={styles.mapCard}>
              <DistrictMap
                lang={lang}
                searchIcon={<Icon icon={Search01Icon} size={15} />}
                resetIcon={<Icon icon={RotateCcwIcon} size={13} />}
              />
            </div>
            <div className={styles.districtList}>
              {D.map((d: any) => (
                <Link key={d.id} href={`/districts/${d.slug}`} className={styles.districtRow}>
                  <span className={styles.districtMain}>
                    <span className={styles.districtName}>{bn && d.name_bn ? d.name_bn : d.name}</span>
                    <span className={styles.districtMeta}>{d.headquarters}</span>
                  </span>
                  <span className={styles.districtStats}>
                    {d.news_count} {bn ? 'খবর' : 'news'} · {d.jobs_count} {bn ? 'চাকরি' : 'jobs'} · {d.ads_count} {bn ? 'বিজ্ঞাপন' : 'ads'}
                  </span>
                  <Icon icon={ArrowRight01Icon} size={15} />
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.faqSection} aria-label={bn ? 'সাধারণ প্রশ্ন' : 'Common questions'}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>{bn ? 'সাধারণ প্রশ্ন' : 'Common questions'}</h2>
          </div>
          <div className={styles.faqList}>
            {faqs.map(item => (
              <div key={item.question} className={styles.faqItem}>
                <h3 className={styles.faqQuestion}>{item.question}</h3>
                <p className={styles.faqAnswer}>
                  {item.answer}{' '}
                  {item === faqs[0]
                    ? <Link href="/jobs">{bn ? 'সব চাকরি দেখুন' : 'Browse all jobs'}</Link>
                    : <Link href="/districts/west-tripura">{bn ? 'পশ্চিম ত্রিপুরা ড্যাশবোর্ড' : 'West Tripura dashboard'}</Link>}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
