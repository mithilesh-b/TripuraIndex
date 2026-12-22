import { api, fmtDate, siteUrl } from '@/lib/api';
import { Crumb, JsonLd, BnPending } from '@/components/Cards';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { ArrowUpRight, CalendarDays, FileText } from 'lucide-react';
import { OpenAskButton } from '@/components/AskPanel';
import JobsListing from '@/components/JobsListing';
import { breadcrumbs, detailPath, noIndex, pageMetadata } from '@/lib/seo';
import { cache } from 'react';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
const TYPES = ['government', 'private', 'apprenticeships', 'apprenticeship'];
const getNotice = cache((slug: string) => api(`/api/jobs-by-slug/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params, searchParams }: any): Promise<Metadata> {
  const slug = params.slug;
  if (TYPES.includes(slug)) {
    const type = slug === 'apprenticeship' ? 'apprenticeships' : slug;
    return pageMetadata(`/jobs/${type}`, `Tripura ${type[0].toUpperCase()}${type.slice(1)} Recruitment`,
      `Find ${type} notices, recruitment deadlines and verified source links in the Tripura Index jobs directory.`,
      !Object.values(searchParams || {}).some(Boolean));
  }
  const j = await getNotice(slug);
  if (!j) return { title: 'Recruitment Notice', robots: noIndex };
  const kind = j.notice_type === 'result' ? 'Result' : j.notice_type === 'admit-card' ? 'Admit card' : 'Recruitment notice';
  const deadline = kind === 'Recruitment notice' && j.deadline ? ` Application deadline ${fmtDate(j.deadline)}.` : '';
  return pageMetadata(detailPath('jobs', j.slug), j.title, `${kind}${j.organization ? ` from ${j.organization}` : ''}. ${j.title}.${deadline}`);
}
export default async function Page({ params, searchParams }: any) {
  const slug = params.slug;
  const lang = cookies().get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  if (TYPES.includes(slug)) {
    const type = slug === 'apprenticeships' ? 'apprenticeship' : slug;
    return <JobsListing searchParams={{ ...searchParams, type }} />;
  }
  const j = await getNotice(slug);
  if (!j) notFound();
  const ns = bn ? 'অফিসিয়াল বিজ্ঞপ্তিতে উল্লেখ নেই।' : 'Not specified in official notification.';
  const isUpdate = j.notice_type === 'result' || j.notice_type === 'admit-card';
  const path = detailPath('jobs', j.slug);
  const source = j.notification_url || j.source_url;
  const jobStatus = j.computed_status || j.status;
  const facts: [string, any][] = [
    [bn ? 'সংস্থা' : 'Organisation', j.organization], [bn ? 'পদ' : 'Post', j.post_name || j.title], [bn ? 'বিজ্ঞাপন নং' : 'Advertisement No.', j.advertisement_no],
    [bn ? 'শূন্যপদ' : 'Vacancies', j.vacancies], [bn ? 'যোগ্যতা' : 'Qualification', j.qualification], [bn ? 'বয়সসীমা' : 'Age limit', j.age_limit],
    [bn ? 'বেতন / স্কেল' : 'Salary / pay scale', j.salary], [bn ? 'অভিজ্ঞতা' : 'Experience', j.experience],
    [bn ? 'আবেদন শুরু' : 'Application start', fmtDate(j.application_start)], [bn ? 'আবেদনের শেষ তারিখ' : 'Application deadline', fmtDate(j.deadline)],
    [bn ? 'আবেদন ফি' : 'Application fee', j.fee], [bn ? 'অবস্থান' : 'Location', j.location || j.district_slug], [bn ? 'নির্বাচন প্রক্রিয়া' : 'Selection process', j.selection_process],
  ];
  return (
    <article className="site-page container-x max-w-4xl py-8 md:py-10">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebPage', name: j.title, url: `${siteUrl}${path}`, citation: source || undefined }} />
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Jobs', path: '/jobs' }, { name: j.title, path }])} />
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'চাকরি' : 'Jobs', href: '/jobs' }, { label: j.title }]} />
      <p className="ui-eyebrow capitalize">{j.job_type} · {(isUpdate ? j.notice_type : j.computed_status || j.status || '').replaceAll('-', ' ')}</p>
      <h1 className="ui-title mt-3">{bn && j.title_bn ? j.title_bn : j.title}</h1>
      <p className="ui-meta mt-3">
        {j.organization && <span>{j.organization}</span>}
        {j.deadline && <time dateTime={j.deadline} className="font-medium text-[var(--accent)]">{bn ? 'শেষ তারিখ' : 'Deadline'} {fmtDate(j.deadline)}</time>}
        {j.last_verified_at && <span>{bn ? 'সর্বশেষ যাচাই' : 'Last verified'} {fmtDate(j.last_verified_at)}</span>}
      </p>
      {!isUpdate && ['closed', 'expired'].includes(jobStatus) && <p className="mt-4 text-sm text-[var(--muted)]">{bn ? 'এই বিজ্ঞপ্তির আবেদনের সময়সীমা শেষ হয়েছে।' : 'The application period for this notice has closed.'}</p>}
      <BnPending item={j} lang={lang} />
      <div className="mt-6 flex flex-wrap gap-2.5">
        {j.apply_url && <a href={j.apply_url} target="_blank" rel="noopener" className="btn !bg-teal-700 hover:!bg-teal-800">{isUpdate ? bn ? 'অফিসিয়াল আপডেট দেখুন' : 'View official update' : bn ? 'অফিসিয়াল ওয়েবসাইটে আবেদন করুন' : 'Apply on official website'}<ArrowUpRight size={16} aria-hidden /></a>}
        {j.notification_url && <a href={j.notification_url} target="_blank" rel="noopener" className="btn !bg-transparent !text-[var(--accent)] border border-[var(--rule)] hover:border-[var(--accent)]"><FileText size={15} aria-hidden />{bn ? 'অফিসিয়াল বিজ্ঞপ্তি (PDF) ডাউনলোড' : 'Download official notification (PDF)'}</a>}
        <Link href="/recruitment-calendar" className="btn !bg-transparent !text-[var(--accent)] border border-[var(--rule)] hover:border-[var(--accent)]"><CalendarDays size={15} aria-hidden />{bn ? 'ক্যালেন্ডারে দেখুন' : 'View in calendar'}</Link>
      </div>
      <section className="mt-10" aria-label={bn ? 'বিজ্ঞপ্তির বিবরণ' : 'Notification details'}>
        <div className="ui-section-title"><h2>{bn ? 'বিজ্ঞপ্তির বিবরণ' : 'Notification details'}</h2></div>
        <dl className="ui-rows text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="flex flex-wrap gap-x-6 gap-y-1 py-3">
              <dt className="w-44 shrink-0 font-semibold">{k}</dt>
              <dd className={v == null ? 'text-[var(--muted)]' : ''}>{v ?? ns}</dd>
            </div>))}
        </dl>
        {j.source_url && <p className="mt-4 text-sm text-[var(--muted)]">{bn ? 'উৎস' : 'Source'}: <a href={j.source_url} target="_blank" rel="noopener" className="font-medium text-[var(--accent)] hover:underline">{j.source_url}</a></p>}
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{bn ? 'আবেদনের আগে অফিসিয়াল বিজ্ঞপ্তিতে যোগ্যতা, তারিখ ও ফি যাচাই করুন। Tripura Index অফিসিয়াল বিজ্ঞপ্তির সারসংক্ষেপ দেয় ও লিংক করে; এটি নিয়োগকারী কর্তৃপক্ষ নয়।' : 'Always confirm eligibility, dates and fees in the official notification before applying. Tripura Index summarises official notices and links out; it is not the recruiting authority.'}</p>
        <p className="mt-3 text-sm">
          <Link href="/account" className="font-medium text-[var(--accent)] hover:underline">{bn ? 'সংরক্ষণ করুন / রিমাইন্ডার সেট করুন' : 'Save / set a reminder'}</Link>
          {' · '}<OpenAskButton jobSlug={j.slug} label={bn ? 'এই বিজ্ঞপ্তি সম্পর্কে জিজ্ঞাসা করুন' : 'Ask about this notification →'} className="font-medium text-[var(--accent)] hover:underline" />
        </p>
      </section>
      {j.updates?.length > 0 && (
        <section className="mt-10" aria-label={bn ? 'আপডেট ইতিহাস' : 'Update history'}>
          <div className="ui-section-title"><h2>{bn ? 'আপডেট ইতিহাস' : 'Update history'}</h2></div>
          <div className="ui-rows">{j.updates.map((u: any) => (
            <p key={u.id} className="py-3 text-sm"><b>{u.field}:</b> {u.old_value || '—'} → <b>{u.new_value}</b> <span className="text-[var(--muted)]">({fmtDate(u.created_at)})</span> — {u.note}</p>))}
          </div>
        </section>
      )}
      {j.documents?.length > 0 && (
        <section className="mt-10" aria-label={bn ? 'অফিসিয়াল নথি' : 'Official document'}>
          <div className="ui-section-title"><h2>{bn ? 'অফিসিয়াল নথি' : 'Official document'}</h2></div>
          <div className="ui-rows">{j.documents.map((d: any) => (
            <p key={d.id} className="py-3 text-sm">
              <a href={d.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"><FileText size={15} aria-hidden />{d.title}</a>
              {d.page_count ? <span className="text-[var(--muted)]"> · {d.page_count} {bn ? 'পৃষ্ঠা (লেখা তোলা হয়েছে)' : 'pages (text extracted)'}</span> : null}
            </p>))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">{bn ? 'উপরের মূল অফিসিয়াল বিজ্ঞপ্তিই কর্তৃত্বপূর্ণ উৎস; বাংলা ব্যাখ্যার পাশাপাশি এটি রাখা হয়েছে।' : 'The original official notice above remains the authoritative source alongside any Bangla explanation.'}</p>
        </section>
      )}
    </article>
  );
}
