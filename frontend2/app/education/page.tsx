import { api } from '@/lib/api';
import { Empty, Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import { ArrowUpRight } from 'lucide-react';
export const dynamic = 'force-dynamic';
import { breadcrumbs, collectionPage, pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/education', 'Tripura Education Updates', 'Find TBSE, Tripura University, admissions, scholarships and entrance exam notices with source links.');
export default async function Page() {
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const E = (await api('/api/education')) || [];
  return (
    <div className="site-page container-x py-8 md:py-10">
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Education', path: '/education' }])} />
      {E.length > 0 && (
        <JsonLd data={collectionPage({
          name: 'Tripura Education Updates',
          description: 'TBSE, Tripura University, admission, scholarship and entrance examination notices with official source links.',
          path: '/education',
          language: bn ? 'bn-IN' : 'en-IN',
          items: E.map((e: any) => ({ name: bn && e.title_bn ? e.title_bn : e.title, description: e.summary || undefined })),
        })} />
      )}
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'শিক্ষা' : 'Education' }]} />
      <p className="ui-eyebrow">{bn ? 'শিক্ষা' : 'Education'}</p>
      <h1 className="ui-title mt-2">{bn ? 'শিক্ষা ও বৃত্তি' : 'Education & Scholarships'}</h1>
      <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'অফিসিয়াল উৎসের আপডেট: TBSE মাধ্যমিক/উচ্চমাধ্যমিক, ত্রিপুরা বিশ্ববিদ্যালয়ের ভর্তি, বৃত্তি ও প্রবেশিকা পরীক্ষা।' : 'Official-source updates: TBSE Madhyamik / Higher Secondary, Tripura University admissions, scholarships and entrance examinations.'}</p>
      <section className="mt-10" aria-label={bn ? 'শিক্ষা আপডেট' : 'Education updates'}>
        {E.length ? <div className="ui-rows">{E.map((e: any) => (
          <article key={e.id} className="group py-5">
            <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.015em]">{bn && e.title_bn ? e.title_bn : e.title}</h2>
            {e.summary && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{e.summary}</p>}
            <p className="ui-meta mt-2">
              {e.organization && <span>{e.organization}</span>}
              {e.source_url && <a href={e.source_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline">{bn ? 'অফিসিয়াল উৎস' : 'Official source'}<ArrowUpRight size={13} aria-hidden /></a>}
            </p>
          </article>))}</div> : <Empty lang={lang} />}
      </section>
    </div>
  );
}
