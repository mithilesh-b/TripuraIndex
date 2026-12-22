import { api } from '@/lib/api';
import Link from 'next/link';
import { Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import { ArrowRight, ChevronRight } from 'lucide-react';
import DistrictMap from '@/components/DistrictMap';
export const dynamic = 'force-dynamic';
import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/districts', 'Explore Tripura Districts', 'Find maps, local news, recruitment notices and district headquarters for West Tripura, Sepahijala, Gomati, South Tripura, Khowai, Dhalai, Unakoti and North Tripura.');
export default async function Page() {
  const D = await api('/api/districts') || [];
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const totalJobs = D.reduce((a: number, d: any) => a + (d.jobs_count || 0), 0);
  return (
    <div className="site-page container-x flex flex-col gap-10 py-8 md:py-10">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Tripura Districts', itemListElement: D.map((d: any, i: number) => ({ '@type': 'ListItem', position: i + 1, name: d.name, url: `https://tripuraindex.in/districts/${d.slug}` })) }} />
      <div>
        <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'জেলা' : 'Districts' }]} />
        <p className="ui-eyebrow">{bn ? 'জেলাসমূহ' : 'Districts'}</p>
        <h1 className="ui-title mt-2">{bn ? 'ত্রিপুরার জেলাসমূহ' : 'Explore Tripura Districts'}</h1>
        <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'মানচিত্রে একটি জেলা নির্বাচন করুন — তার সর্বশেষ যাচাইকৃত খবর, চাকরি, শিক্ষা ও বিজ্ঞাপন ড্যাশবোর্ডে দেখাবে।' : 'Select a district on the map to open its dashboard with verified news, jobs, education and advertisements.'}</p>
      </div>
      <section aria-label={bn ? 'জেলা মানচিত্র ও তালিকা' : 'District map and list'}>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div className="overflow-auto rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60 md:p-5"><DistrictMap lang={lang} /></div>
          <div>
            <div className="ui-rows">
              {D.map((d: any) => (
                <Link key={d.id} href={`/districts/${d.slug}`} className="group flex items-center justify-between gap-3 py-3.5">
                  <span>
                    <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{bn && d.name_bn ? d.name_bn : d.name}</span>
                    <span className="ui-meta mt-0.5">{d.headquarters}</span>
                  </span>
                  <span className="ui-meta shrink-0">{d.news_count} {bn ? 'খবর' : 'news'} · {d.jobs_count} {bn ? 'চাকরি' : 'jobs'} · {d.ads_count} {bn ? 'বিজ্ঞাপন' : 'ads'}</span>
                  <ChevronRight size={16} className="shrink-0 text-[var(--muted)]" aria-hidden />
                </Link>))}
            </div>
            <Link href="/explore-tripura" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'উন্নত মানচিত্র খুলুন' : 'Open advanced Tripura map'}<ArrowRight size={15} aria-hidden /></Link>
          </div>
        </div>
      </section>
      <section aria-label={bn ? 'সাধারণ প্রশ্ন' : 'Common questions'}>
        <div className="ui-section-title"><h2>{bn ? 'সাধারণ প্রশ্ন' : 'Common questions'}</h2></div>
        <div className="ui-rows">
          <div className="py-4">
            <h3 className="font-semibold">{bn ? 'ত্রিপুরায় সর্বশেষ চাকরি কী কী?' : 'What are the latest jobs in Tripura?'}</h3>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
              {bn ? `বর্তমানে আটটি জেলায় মোট ${totalJobs}টি জেলা-নির্ধারিত প্রকাশিত বিজ্ঞপ্তি আছে (রাজ্যব্যাপী বিজ্ঞপ্তি জেলা গণনায় ধরা হয়নি)।` : `There are currently ${totalJobs} district-assigned published vacancies across the eight districts (statewide notices excluded from district counts).`}{' '}
              <Link className="font-medium text-[var(--accent)] hover:underline" href="/jobs">{bn ? 'সব চাকরি দেখুন' : 'Browse all jobs'}</Link>
            </p>
          </div>
          <div className="py-4">
            <h3 className="font-semibold">{bn ? 'আগরতলা কোন জেলায়?' : 'Which district is Agartala in?'}</h3>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
              {bn ? 'আগরতলা পশ্চিম ত্রিপুরা জেলার সদর দপ্তর।' : 'Agartala is the headquarters of West Tripura district.'}{' '}
              <Link className="font-medium text-[var(--accent)] hover:underline" href="/districts/west-tripura">{bn ? 'পশ্চিম ত্রিপুরা ড্যাশবোর্ড' : 'West Tripura dashboard'}</Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
