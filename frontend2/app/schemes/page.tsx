import { api } from '@/lib/api';
import { Empty, Crumb, JsonLd } from '@/components/Cards';
import { cookies } from 'next/headers';
import { ArrowUpRight } from 'lucide-react';
export const dynamic = 'force-dynamic';
import { breadcrumbs, collectionPage, pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/schemes', 'Tripura Government Schemes', 'Find eligibility, benefits, required documents and official links for state and central schemes relevant to Tripura.');
export default async function Page() {
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const S = (await api('/api/schemes')) || [];
  return (
    <div className="site-page container-x py-8 md:py-10">
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Government Schemes', path: '/schemes' }])} />
      {S.length > 0 && (
        <JsonLd data={collectionPage({
          name: 'Tripura Government Schemes',
          description: 'Eligibility, benefits, documents and official links for state and central schemes relevant to Tripura.',
          path: '/schemes',
          language: bn ? 'bn-IN' : 'en-IN',
          items: S.map((s: any) => ({ name: bn && s.title_bn ? s.title_bn : s.title, description: s.summary || undefined })),
        })} />
      )}
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'সরকারি প্রকল্প' : 'Government Schemes' }]} />
      <p className="ui-eyebrow">{bn ? 'সরকারি সেবা' : 'Public services'}</p>
      <h1 className="ui-title mt-2">{bn ? 'সরকারি প্রকল্প' : 'Government Schemes'}</h1>
      <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'অফিসিয়াল সরকারি উৎসকে অগ্রাধিকার দেওয়া হয়। আবেদনের আগে অফিসিয়াল পোর্টালে যোগ্যতা যাচাই করুন।' : 'Prioritising official government sources. Always confirm eligibility on the official portal.'}</p>
      <section className="mt-10" aria-label={bn ? 'প্রকল্প তালিকা' : 'Schemes'}>
        {S.length ? <div className="ui-rows">{S.map((s: any) => (
          <article key={s.id} className="py-5">
            <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.015em]">{bn && s.title_bn ? s.title_bn : s.title}</h2>
            {s.summary && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{s.summary}</p>}
            <dl className="mt-3 grid max-w-3xl gap-1.5 text-sm sm:grid-cols-3">
              {s.eligibility && <div><dt className="font-semibold">{bn ? 'যোগ্যতা' : 'Eligibility'}</dt><dd className="text-[var(--muted)]">{s.eligibility}</dd></div>}
              {s.benefits && <div><dt className="font-semibold">{bn ? 'সুবিধা' : 'Benefits'}</dt><dd className="text-[var(--muted)]">{s.benefits}</dd></div>}
              {s.documents && <div><dt className="font-semibold">{bn ? 'নথি' : 'Documents'}</dt><dd className="text-[var(--muted)]">{s.documents}</dd></div>}
            </dl>
            {s.official_url && <a href={s.official_url} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'অফিসিয়াল পেজ' : 'Official page'}<ArrowUpRight size={14} aria-hidden /></a>}
          </article>))}</div> : <Empty lang={lang} />}
      </section>
    </div>
  );
}
