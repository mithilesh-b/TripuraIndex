import { api } from '@/lib/api';
import { NewsCard, Empty, Crumb } from '@/components/Cards';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { Search } from 'lucide-react';
import { newsCategories, newsMetadata, type SearchParams } from '@/lib/seo';
import ContentRefresh from '@/components/ContentRefresh';
export const dynamic = 'force-dynamic';
export function generateMetadata({ searchParams = {} }: { searchParams?: SearchParams }) {
  const category = typeof searchParams.category === 'string' && newsCategories.includes(searchParams.category) ? searchParams.category : '';
  return newsMetadata(category, !searchParams.q && !searchParams.district && (!searchParams.category || Boolean(category)));
}
export default async function Page({ searchParams = {} }: { searchParams?: SearchParams }) {
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const q = new URLSearchParams();
  for (const key of ['category', 'district', 'q']) {
    const value = searchParams[key];
    if (typeof value === 'string' && value) q.set(key, value);
  }
  const data = await api(`/api/news?limit=60&${q}`);
  const items = data?.items || [];
  const active = q.get('category');
  const pill = (href: string, label: string, isActive: boolean) => (
    <Link key={label} href={href} aria-current={isActive ? 'page' : undefined} className="ui-chip capitalize">{label}</Link>
  );
  return (
    <div className="site-page container-x py-8 md:py-10">
      <ContentRefresh />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'খবর' : 'News' }]} />
      <p className="ui-eyebrow">{bn ? 'ত্রিপুরা' : 'Tripura'}</p>
      <h1 className="ui-title mt-2">{bn ? 'ত্রিপুরার খবর' : 'Tripura News'}</h1>
      <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'মূল উৎসের শিরোনাম ও লিংক দেখুন। পুরো প্রতিবেদন মূল প্রকাশকের ওয়েবসাইটে পড়ুন।' : 'Source headlines and links. Read the full report at the original publisher.'}</p>
      <nav aria-label={bn ? 'বিষয়ভিত্তিক খবর' : 'News categories'} className="mt-6 flex flex-wrap gap-2">
        {pill('/news', bn ? 'সব খবর' : 'All news', !active)}
        {newsCategories.map(c => pill(`/news?category=${c}`, c.replaceAll('-', ' '), active === c))}
      </nav>
      <form className="ui-filter mt-6 flex max-w-2xl items-center gap-2" role="search">
        {active && <input type="hidden" name="category" value={active} />}
        <span className="relative flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
          <input name="q" defaultValue={q.get('q') || ''} placeholder={bn ? 'খবর খুঁজুন…' : 'Search news…'} aria-label={bn ? 'খবর খুঁজুন' : 'Search news'} className="input !rounded-full !py-2.5 !pl-10" /></span>
        <button className="btn btn-teal !py-2.5 text-sm">{bn ? 'খুঁজুন' : 'Search'}</button>
      </form>
      <section className="mt-10" aria-label={bn ? 'খবরের তালিকা' : 'News list'}>
        {!data ? <div role="alert" className="rounded-2xl border border-[var(--rule)] p-6"><p>{bn ? 'খবর লোড করা যায়নি। আবার চেষ্টা করুন।' : 'Could not load news. Please try again.'}</p><Link href={`/news?${q}`} className="mt-3 inline-block font-medium text-[var(--accent)] underline">{bn ? 'আবার চেষ্টা করুন' : 'Retry'}</Link></div> : items.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((n: any) => <NewsCard key={n.id} n={n} lang={lang} />)}</div> : <Empty lang={lang} />}
      </section>
    </div>
  );
}
