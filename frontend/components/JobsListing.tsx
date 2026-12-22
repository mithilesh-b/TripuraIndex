import Link from 'next/link';
import { cookies } from 'next/headers';
import { ArrowLeft, ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { JobCard, Empty, Crumb, JsonLd } from './Cards';
import JobCategories from './JobCategories';
import JobTrending from './JobTrending';
import { JOB_FILTER_CATEGORIES } from '@/lib/job-categories';
import { breadcrumbs } from '@/lib/seo';
import ContentRefresh from './ContentRefresh';

type Params = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 20;
const officialBoards = {
  'tripura-government': [
    ['Tripura', 'https://tripura.gov.in/recruitments'],
    ['TPSC', 'https://tpsc.tripura.gov.in/'],
    ['Employment Services', 'https://employment.tripura.gov.in/'],
  ],
  'central-government': [
    ['UPSC', 'https://www.upsc.gov.in/advertisements/'],
    ['SSC', 'https://ssc.gov.in/'],
    ['Railways', 'https://rrb.indianrailways.gov.in/'],
    ['ISRO', 'https://www.isro.gov.in/CurrentOpportunities.html'],
    ['DRDO', 'https://www.drdo.gov.in/drdo/en/offerings/vacancies'],
  ],
};

export default async function JobsListing({ searchParams = {} }: { searchParams?: Params }) {
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const value = (key: string) => typeof searchParams[key] === 'string' ? searchParams[key] as string : '';
  const category = value('category');
  const boards = category === 'tripura-government' || category === 'central-government' ? officialBoards[category] : null;
  const selected = JOB_FILTER_CATEGORIES.find(item => item.id === category);
  const update = category === 'results' || category === 'admit-cards';
  const type = value('type');
  const active = !update && value('active') === '1';
  const closing = !update && value('closing') === '1';
  const parsedPage = Number(value('page'));
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const params = new URLSearchParams();
  for (const key of ['q', 'district', 'category', 'type', 'qualification']) if (value(key)) params.set(key, value(key));
  if (active) params.set('active', '1');
  if (closing) params.set('closing', '1');
  const query = new URLSearchParams(params);
  query.set('skip', String((page - 1) * PAGE_SIZE));
  query.set('limit', String(PAGE_SIZE));
  const [data, districts, categories] = await Promise.all([
    api(`/api/jobs?${query}`), api('/api/districts'), api('/api/job-categories'),
  ]);
  const items = data?.items || [];
  const total = data?.total || 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  function href(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, val] of Object.entries(changes)) { if (val) next.set(key, val); else next.delete(key); }
    return `/jobs${next.size ? `?${next}` : ''}#job-listings`;
  }
  const tabs = [
    { label: bn ? 'সব ধরন' : 'All types', value: '' },
    { label: bn ? 'সরকারি' : 'Government', value: 'government' },
    { label: bn ? 'বেসরকারি' : 'Private', value: 'private' },
    { label: bn ? 'অ্যাপ্রেন্টিসশিপ' : 'Apprenticeships', value: 'apprenticeship' },
  ];
  return (
    <div className="site-page container-x py-8 md:py-10">
      <ContentRefresh />
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Jobs', path: '/jobs' }])} />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'চাকরি' : 'Jobs' }]} />
      <p className="ui-eyebrow">{bn ? 'কর্মসংস্থান' : 'Employment'}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="ui-title">{bn ? 'ত্রিপুরায় চাকরি' : 'Jobs in Tripura'}</h1>
        <Link href="/recruitment-calendar" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline">{bn ? 'নিয়োগ ক্যালেন্ডার' : 'Recruitment calendar'}<ArrowRight size={15} aria-hidden /></Link>
      </div>
      <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'নিয়োগের ক্ষেত্র অনুযায়ী চাকরি, ফলাফল ও প্রবেশপত্র খুঁজুন। আবেদনের আগে মূল বিজ্ঞপ্তিতে যোগ্যতা, শেষ তারিখ ও ফি যাচাই করুন।' : 'Browse vacancies, results and admit cards by recruitment category. Check eligibility, the deadline and any fees in the original notice before applying.'}</p>
      <div className="mt-8"><JobCategories counts={categories?.counts} totals={categories?.totals} lang={lang} selected={category} /></div>
      <section id="job-listings" aria-labelledby="job-listings-title" className="mt-10 scroll-mt-40">
        <div className="ui-section-title"><h2 id="job-listings-title">{selected ? bn ? selected.titleBn : selected.title : bn ? 'সব বিজ্ঞপ্তি' : 'All notifications'}</h2><Link href="/jobs#job-listings">{bn ? 'ফিল্টার মুছুন' : 'Clear filters'}</Link></div>
        {boards && <nav aria-label={bn ? 'সরকারি নিয়োগ পোর্টাল' : 'Official recruitment portals'} className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="text-[var(--muted)]">{bn ? 'সরকারি পোর্টাল' : 'Official portals'}</span>
          {boards.map(([name,url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline">{name}<ArrowUpRight size={13} aria-hidden /></a>)}
        </nav>}
        <nav aria-label={bn ? 'চাকরির ধরন' : 'Job types'} className="mt-5 flex flex-wrap gap-2">
          {tabs.map(tab => <Link key={tab.value} href={href({ type: tab.value })} aria-current={type === tab.value ? 'page' : undefined} className="ui-chip">{tab.label}</Link>)}
          {!update && <Link href={href({ closing: closing ? '' : '1' })} aria-current={closing ? 'page' : undefined} className="ui-chip">{bn ? 'শীঘ্রই শেষ' : 'Closing soon'}</Link>}
        </nav>
        <form key={params.toString()} action="/jobs#job-listings" className="ui-filter mt-5 flex flex-wrap items-end gap-3" role="search">
          {type && <input type="hidden" name="type" value={type} />}
          {closing && <input type="hidden" name="closing" value="1" />}
          {value('qualification') && <input type="hidden" name="qualification" value={value('qualification')} />}
          <label className="min-w-0 basis-full text-xs font-medium sm:basis-auto sm:flex-1"><span>{bn ? 'খুঁজুন' : 'Search notifications'}</span><span className="relative mt-2 block"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden /><input name="q" defaultValue={value('q')} placeholder={bn ? 'সংস্থা বা পদের নাম…' : 'Organisation or post…'} className="input !rounded-full !py-2.5 !pl-10 text-sm" /></span></label>
          <label className="min-w-0 basis-full text-xs font-medium sm:basis-auto"><span>{bn ? 'বিভাগ' : 'Category'}</span><select name="category" defaultValue={category} className="input mt-2 !rounded-full !py-2.5 text-sm sm:w-64"><option value="">{bn ? 'সব বিভাগ' : 'All Categories'}</option>{JOB_FILTER_CATEGORIES.map(item => <option key={item.id} value={item.id}>{bn ? item.titleBn : item.option}</option>)}</select></label>
          <label className="min-w-0 basis-full text-xs font-medium sm:basis-auto"><span>{bn ? 'জেলা' : 'District'}</span><select name="district" defaultValue={value('district')} className="input mt-2 !rounded-full !py-2.5 text-sm sm:w-44"><option value="">{bn ? 'সব জেলা' : 'All districts'}</option>{(districts || []).map((d: any) => <option key={d.id} value={d.slug}>{bn && d.name_bn ? d.name_bn : d.name}</option>)}</select></label>
          <button className="btn btn-teal !py-2.5 text-sm">{bn ? 'ছাঁকুন' : 'Filter'}</button>
          <label className="flex basis-full items-center gap-2 text-sm"><input type="checkbox" name="active" value="1" defaultChecked={active} className="accent-teal-700" />{bn ? 'শুধু সক্রিয় আবেদন' : 'Active applications only'}</label>
          <JobTrending lang={lang} className="basis-full border-t border-[var(--rule)] pt-4" />
        </form>
        {data ? <>
          <p className="mb-5 mt-6 text-sm text-[var(--muted)]" role="status">{new Intl.NumberFormat(bn ? 'bn-IN' : 'en-IN').format(total)} {bn ? 'টি বিজ্ঞপ্তি পাওয়া গেছে' : 'notifications found'}</p>
          {items.length ? <div className="grid gap-4 lg:grid-cols-2">{items.map((job: any) => <JobCard key={job.id} j={job} lang={lang} />)}</div> : <Empty lang={lang} />}
          {pages > 1 && <nav aria-label={bn ? 'বিজ্ঞপ্তির পৃষ্ঠা' : 'Notification pages'} className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--rule)] pt-5">{page > 1 ? <Link href={href({ page: String(page - 1) })} className="ui-chip gap-2"><ArrowLeft size={15} aria-hidden />{bn ? 'আগের পৃষ্ঠা' : 'Previous'}</Link> : <span />}<span className="text-sm text-[var(--muted)]">{bn ? `${page} / ${pages} পৃষ্ঠা` : `Page ${page} of ${pages}`}</span>{page < pages ? <Link href={href({ page: String(page + 1) })} className="ui-chip gap-2">{bn ? 'পরের পৃষ্ঠা' : 'Next'}<ArrowRight size={15} aria-hidden /></Link> : <span />}</nav>}
        </> : <div className="mt-6 rounded-2xl border border-[var(--rule)] p-6" role="alert"><p>{bn ? 'বিজ্ঞপ্তি লোড করা যায়নি। আবার চেষ্টা করুন।' : 'Could not load notifications. Please try again.'}</p><Link href={href({ page: String(page) })} className="mt-3 inline-block font-medium text-[var(--accent)] underline">{bn ? 'আবার চেষ্টা করুন' : 'Retry'}</Link></div>}
      </section>
    </div>
  );
}
