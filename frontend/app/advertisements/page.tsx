import { api } from '@/lib/api';
import { AdCard, Empty, Crumb } from '@/components/Cards';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { ArrowRight } from 'lucide-react';
export const dynamic = 'force-dynamic';
import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/advertisements', 'Advertisements in Tripura', 'Browse sponsored local offers, events and promotions from Tripura businesses.');
export default async function Page({ searchParams }: any) {
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const qs = new URLSearchParams(searchParams || {});
  const [data, cats, districts] = await Promise.all([
    api(`/api/advertisements?limit=60&${qs}`),
    api('/api/categories?kind=advertisement'),
    api('/api/districts'),
  ]);
  const items = data?.items || [];
  return (
    <div className="site-page container-x py-8 md:py-10">
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'বিজ্ঞাপন' : 'Advertise in Tripura' }]} />
      <p className="ui-eyebrow">{bn ? 'বিজ্ঞাপন' : 'Advertise'}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="ui-title">{bn ? 'ত্রিপুরায় বিজ্ঞাপন' : 'Advertise in Tripura'}</h1>
        <Link href="/advertise" className="btn !bg-teal-700 !py-2.5 text-sm hover:!bg-teal-800">{bn ? 'বিজ্ঞাপন দিন' : 'Place an advertisement'}<ArrowRight size={15} aria-hidden /></Link>
      </div>
      <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'স্থানীয় অফার ও প্রচার। প্রতিটি বিজ্ঞাপন “স্পনসরড” হিসেবে লেবেল করা হয় এবং প্রকাশের আগে মডারেট করা হয়।' : 'Local offers and promotions. Every advertisement is labelled “Sponsored” and moderated before publishing.'}</p>
      <form className="mt-6 flex flex-wrap items-center gap-2" aria-label={bn ? 'ফিল্টার' : 'Filters'}>
        <select name="category" aria-label={bn ? 'বিভাগ' : 'Category'} className="input max-w-[240px] !rounded-full !py-2.5"><option value="">{bn ? 'সব বিভাগ' : 'All categories'}</option>{(cats || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}</select>
        <select name="district" aria-label={bn ? 'জেলা' : 'District'} className="input max-w-[200px] !rounded-full !py-2.5"><option value="">{bn ? 'সব জেলা' : 'All districts'}</option>{(districts || []).map((d: any) => <option key={d.id} value={d.slug}>{d.name}</option>)}</select>
        <button className="btn btn-teal !py-2.5 text-sm">{bn ? 'ছাঁকুন' : 'Filter'}</button>
      </form>
      <section className="mt-10" aria-label={bn ? 'বিজ্ঞাপন তালিকা' : 'Advertisements'}>
        {items.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((a: any) => <AdCard key={a.id} a={a} lang={lang} />)}</div> : <Empty lang={lang} />}
      </section>
    </div>
  );
}
