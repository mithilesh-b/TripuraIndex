import { api } from '@/lib/api';
import { Crumb, Empty } from '@/components/Cards';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { ChevronRight, Search } from 'lucide-react';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Search Tripura Index', robots: { index: false, follow: true } };
export default async function Page(props: any) {
  const searchParams = await props.searchParams;
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const q = searchParams?.q || '';
  const type = searchParams?.type || 'all';
  const data = q ? await api(`/api/search?q=${encodeURIComponent(q)}&type=${type}`) : null;
  const items = data?.items || [];
  const types: [string, string][] = [[bn ? 'সব' : 'All', 'all'], [bn ? 'খবর' : 'News', 'news'], [bn ? 'চাকরি' : 'Jobs', 'jobs'], [bn ? 'জেলা' : 'Districts', 'districts'], [bn ? 'শিক্ষা' : 'Education', 'education'], [bn ? 'প্রকল্প' : 'Schemes', 'schemes'], [bn ? 'বিজ্ঞাপন' : 'Ads', 'advertisements'], [bn ? 'অনুষ্ঠান' : 'Events', 'events']];
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'খুঁজুন' : 'Search' }]} />
      <p className="ui-eyebrow">{bn ? 'খুঁজুন' : 'Search'}</p>
      <h1 className="ui-title mt-2">{bn ? 'Tripura Index-এ খুঁজুন' : 'Search Tripura Index'}</h1>
      <form className="ui-filter mt-6 flex max-w-2xl flex-wrap items-center gap-2" role="search">
        <span className="relative flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
          <input name="q" defaultValue={q} autoFocus placeholder={bn ? 'চেষ্টা করুন: TPSC, T-TET, আগরতলা, বৃত্তি…' : 'Try: TPSC, T-TET, Agartala, scholarship…'} aria-label={bn ? 'অনুসন্ধান' : 'Search query'} className="input !rounded-full !py-3 !pl-10" /></span>
        <select name="type" defaultValue={type} aria-label={bn ? 'ধরন' : 'Type'} className="input max-w-[170px] !rounded-full !py-3">{types.map(([x, v]) => <option key={v} value={v}>{x}</option>)}</select>
        <button className="btn btn-teal !py-3 text-sm">{bn ? 'খুঁজুন' : 'Search'}</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
        {['TPSC jobs', 'T-TET', 'Tripura news', 'scholarship', 'West Tripura'].map(x => <Link key={x} href={`/search?q=${encodeURIComponent(x)}`} className="ui-chip">{x}</Link>)}
      </div>
      <section className="mt-10" aria-label={bn ? 'ফলাফল' : 'Results'}>
        {q && !items.length && <Empty lang={lang} />}
        {items.length > 0 && <div className="ui-rows">{items.map((r: any) => (
          <Link key={r.type + r.slug} href={r.url} className="group flex items-center justify-between gap-4 py-4">
            <span className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">{r.type}</span>
              <span className="mt-1 block truncate text-[15px] font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{r.title}</span>
              {r.description && <span className="mt-1 line-clamp-2 block text-sm text-[var(--muted)]">{r.description}</span>}
            </span>
            <ChevronRight size={17} className="shrink-0 text-[var(--muted)]" aria-hidden />
          </Link>))}</div>}
      </section>
    </div>
  );
}
