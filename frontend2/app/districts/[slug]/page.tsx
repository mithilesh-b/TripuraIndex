import { api, siteUrl } from '@/lib/api';
import { breadcrumbs, detailPath, noIndex, organizationId, pageMetadata, websiteId } from '@/lib/seo';
import { NewsCard, JobCard, AdCard, Empty, Crumb, JsonLd } from '@/components/Cards';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import DistrictMap from '@/components/DistrictMap';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
export async function generateMetadata(props: any): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const dash = await api(`/api/districts/${encodeURIComponent(params.slug)}/dashboard`);
  if (!dash) return { title: 'District Guide', robots: noIndex };
  const d = dash.district;
  return pageMetadata(detailPath('districts', d.slug), `${d.name} District News, Jobs and Updates`,
    `Find news, recruitment notices and official district information for ${d.name}, Tripura.${d.headquarters ? ` The district headquarters is ${d.headquarters}.` : ''}`,
    !['category', 'type', 'date_from', 'date_to'].some(key => searchParams?.[key]));
}
export default async function Page(props: any) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const qs = new URLSearchParams(searchParams || {});
  const dash = await api(`/api/districts/${encodeURIComponent(params.slug)}/dashboard${qs.size ? `?${qs}` : ''}`);
  if (!dash) notFound();
  const d = dash.district, st = dash.stats;
  const path = detailPath('districts', d.slug);
  const stats: [string, any][] = [[bn ? 'নিয়োগ বিজ্ঞপ্তি' : 'Job notices', st.active_jobs], [bn ? 'প্রকাশিত খবর' : 'Published headlines', st.news], [bn ? 'আসন্ন ডেডলাইন' : 'Upcoming deadlines', st.upcoming_deadlines], [bn ? 'ঘোষণা' : 'Announcements', st.announcements], [bn ? 'স্থানীয় বিজ্ঞাপন' : 'Local promotions', st.active_promotions]];
  return (
    <div className="site-page container-x py-8 md:py-10">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'AdministrativeArea', '@id': `${siteUrl}${path}#district`, name: d.name, alternateName: d.name_bn || undefined, containedInPlace: { '@type': 'State', name: 'Tripura', containedInPlace: { '@type': 'Country', name: 'India' } }, url: `${siteUrl}${path}`, sameAs: d.official_website || undefined }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${siteUrl}${path}#webpage`, name: bn ? `${d.name_bn || d.name} জেলা` : `${d.name} District News, Jobs and Updates`, url: `${siteUrl}${path}`, inLanguage: bn ? 'bn-IN' : 'en-IN', isPartOf: { '@id': websiteId }, publisher: { '@id': organizationId }, about: { '@id': `${siteUrl}${path}#district` } }} />
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Districts', path: '/districts' }, { name: d.name, path }])} />
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'জেলা' : 'Districts', href: '/districts' }, { label: bn ? d.name_bn : d.name }]} />
          <p className="ui-eyebrow">{bn ? 'জেলা ড্যাশবোর্ড' : 'District dashboard'}</p>
          <h1 className="ui-title mt-2">{bn ? d.name_bn : d.name}</h1>
          <p className="ui-meta mt-3">
            <span>{bn ? 'সদর দপ্তর' : 'Headquarters'}: <b className="font-semibold text-inherit">{d.headquarters}</b></span>
            {d.official_website && <a className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline" href={d.official_website} target="_blank" rel="noopener">{bn ? 'অফিসিয়াল ওয়েবসাইট' : 'Official district website'}<ArrowUpRight size={13} aria-hidden /></a>}
          </p>
          {d.description && <p className="mt-4 max-w-3xl text-[15px] leading-relaxed">{d.description}</p>}
          <div className="mt-6 grid grid-cols-2 border-y border-[var(--rule)] sm:grid-cols-5" role="list" aria-label={bn ? 'পরিসংখ্যান' : 'Statistics'}>
            {stats.map(([k, v]) => (
              <div key={k as string} role="listitem" className="border-r border-[var(--rule)] px-3 py-4 text-center last:border-r-0 max-sm:[&:nth-child(2n)]:border-r-0">
                <b className="block text-xl font-semibold leading-none">{v}</b>
                <small className="mt-1.5 block text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">{k}</small>
              </div>))}
          </div>
          <form className="mt-6 flex flex-wrap items-center gap-2" aria-label={bn ? 'ফিল্টার' : 'Filters'}>
            <input name="category" placeholder={bn ? 'খবরের ধরন (যেমন education)' : 'News category e.g. education'} aria-label={bn ? 'খবরের ধরন' : 'News category'} className="input max-w-[230px] !rounded-full !py-2.5" defaultValue={searchParams?.category} />
            <select name="type" aria-label={bn ? 'চাকরির ধরন' : 'Job type'} className="input max-w-[190px] !rounded-full !py-2.5" defaultValue={searchParams?.type}>
              <option value="">{bn ? 'সব চাকরির ধরন' : 'All job types'}</option><option value="government">{bn ? 'সরকারি' : 'Government'}</option><option value="private">{bn ? 'বেসরকারি' : 'Private'}</option><option value="apprenticeship">{bn ? 'অ্যাপ্রেন্টিসশিপ' : 'Apprenticeship'}</option>
            </select>
            <input type="date" name="date_from" className="input max-w-[170px] !rounded-full !py-2.5" defaultValue={searchParams?.date_from} aria-label={bn ? 'তারিখ থেকে' : 'From date'} />
            <input type="date" name="date_to" className="input max-w-[170px] !rounded-full !py-2.5" defaultValue={searchParams?.date_to} aria-label={bn ? 'তারিখ পর্যন্ত' : 'To date'} />
            <button className="btn btn-teal !py-2.5 text-sm">{bn ? 'ফিল্টার' : 'Filter'}</button>
            <Link href={`/districts/${d.slug}`} className="text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'রিসেট' : 'Reset'}</Link>
          </form>
          <Section title={bn ? 'সর্বশেষ খবর' : `Latest news in ${d.name}`}>{dash.news.length ? <div className="grid gap-5 sm:grid-cols-2">{dash.news.map((n: any) => <NewsCard key={n.id} n={n} lang={lang} />)}</div> : <Empty lang={lang} />}</Section>
          <Section title={bn ? 'চাকরি ও নিয়োগ' : 'Jobs & recruitment'}>
            {dash.jobs.length ? <div className="grid gap-4">{dash.jobs.map((j: any) => <JobCard key={j.id} j={j} lang={lang} />)}</div> : <Empty lang={lang} />}
            <Link href={`/recruitment-calendar?district=${d.slug}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'এই জেলার নিয়োগ ক্যালেন্ডার' : 'Recruitment calendar for this district'}<ArrowRight size={15} aria-hidden /></Link>
          </Section>
          <Section title={bn ? 'শিক্ষা' : 'Education'}>{dash.education.length ? <div className="ui-rows">{dash.education.map((e: any) => (
            <article key={e.id} className="py-4"><h3 className="font-semibold leading-snug">{bn && e.title_bn ? e.title_bn : e.title}</h3>{e.summary && <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{e.summary}</p>}{e.source_url && <a href={e.source_url} target="_blank" rel="noopener" className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'অফিসিয়াল উৎস' : 'Official source'}<ArrowUpRight size={13} aria-hidden /></a>}</article>))}</div> : <Empty lang={lang} />}</Section>
          <Section title={bn ? 'সরকারি প্রকল্প' : 'Government schemes'}>{dash.schemes.length ? <div className="ui-rows">{dash.schemes.map((s: any) => (
            <article key={s.id} className="py-4"><h3 className="font-semibold leading-snug">{bn && s.title_bn ? s.title_bn : s.title}</h3>{s.summary && <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{s.summary}</p>}{s.official_url && <a href={s.official_url} target="_blank" rel="noopener" className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'অফিসিয়াল পেজ' : 'Official page'}<ArrowUpRight size={13} aria-hidden /></a>}</article>))}</div> : <Empty lang={lang} />}</Section>
          <Section title={bn ? 'স্থানীয় বিজ্ঞাপন' : 'Local advertisements'}>{dash.advertisements.length ? <div className="grid gap-5 sm:grid-cols-2">{dash.advertisements.map((a: any) => <AdCard key={a.id} a={a} lang={lang} />)}</div> : <Empty lang={lang} />}</Section>
          {dash.events.length > 0 && <Section title={bn ? 'অনুষ্ঠান' : 'Events'}><div className="ui-rows">{dash.events.map((e: any) => (
            <article key={e.id} className="py-4"><h3 className="font-semibold leading-snug">{e.title}</h3>{e.venue && <p className="ui-meta mt-1"><span>{e.venue}</span></p>}{e.description && <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{e.description}</p>}</article>))}</div></Section>}
        </div>
        <aside className="lg:sticky lg:top-24">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60 md:p-4">
            <h2 className="mb-2 px-1 text-sm font-semibold">{bn ? 'জেলা নির্বাচন' : 'Select district'}</h2>
            <DistrictMap selected={d.slug} lang={lang} compact />
          </div>
          <Link href="/explore-tripura" className="btn btn-teal mt-3 w-full justify-center !py-2.5 text-sm">{bn ? 'উন্নত মানচিত্র' : 'Advanced map'}<ArrowRight size={15} aria-hidden /></Link>
        </aside>
      </div>
    </div>
  );
}
function Section({ title, children }: any) {
  return <section className="mt-12"><div className="ui-section-title"><h2>{title}</h2></div><div className="mt-5">{children}</div></section>;
}
