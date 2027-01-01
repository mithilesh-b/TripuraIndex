import { api, fmtDate, siteUrl } from '@/lib/api';
import { Crumb, JsonLd, BnPending } from '@/components/Cards';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { ArrowUpRight, CalendarDays, FileText } from 'lucide-react';
import { OpenAskButton } from '@/components/AskPanel';
import JobsListing from '@/components/JobsListing';
import { breadcrumbs, detailPath, faqPage, noIndex, organizationId, pageMetadata, publicationDate, websiteId } from '@/lib/seo';
import { cache } from 'react';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
const TYPES = ['government', 'private', 'apprenticeships', 'apprenticeship'];
const getNotice = cache((slug: string) => api(`/api/jobs-by-slug/${encodeURIComponent(slug)}`));

export async function generateMetadata(props: any): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const params = await props.params;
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
export default async function Page(props: any) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const slug = params.slug;
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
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
  const pageUrl = `${siteUrl}${path}`;
  const today = new Date().toISOString().slice(0, 10);
  const deadlinePassed = Boolean(j.deadline && String(j.deadline).slice(0, 10) < today);
  const openStatus = !['closed', 'expired'].includes(String(jobStatus)) && j.status !== 'expired' && !deadlinePassed;
  const datePosted = publicationDate(j.created_at) || publicationDate(j.last_verified_at);
  const validThrough = j.deadline ? (/T/.test(j.deadline) ? j.deadline : `${j.deadline}T23:59:59+05:30`) : undefined;
  const quickAnswer = [
    j.organization ? `${j.organization} has published ${j.title}.` : `${j.title}.`,
    j.vacancies != null ? `Total vacancies: ${j.vacancies}.` : '',
    j.qualification && String(j.qualification).length <= 140 ? `Qualification: ${j.qualification}.` : '',
    j.deadline ? `Application deadline: ${fmtDate(j.deadline)}.` : '',
    'Confirm eligibility, fees and dates in the official notification before applying.',
  ].filter(Boolean).join(' ');
  const faqs: { question: string; answer: string }[] = [];
  if (!isUpdate) {
    if (j.vacancies != null) {
      faqs.push({
        question: `How many vacancies are announced for ${j.post_name || j.title}?`,
        answer: `The official notice lists ${j.vacancies} vacancies. Check the official notification for the post-wise break-up.`,
      });
    }
    if (j.deadline) {
      faqs.push({
        question: 'What is the last date to apply?',
        answer: `The application deadline is ${fmtDate(j.deadline)}. Verify any extension or corrigendum in the official notification.`,
      });
    }
    if (j.qualification) {
      faqs.push({
        question: 'What qualification is required?',
        answer: `${j.qualification} Check the official notification for full eligibility and experience requirements.`,
      });
    }
    if (j.salary) {
      faqs.push({
        question: 'What is the salary or pay scale?',
        answer: `${j.salary} as stated in the official notification.`,
      });
    }
    if (j.organization || j.notification_url || j.source_url) {
      faqs.push({
        question: 'Where can I read the official notification?',
        answer: `Use the official notification link on this page${j.organization ? ` from ${j.organization}` : ''} to verify all details before applying.`,
      });
    }
  }
  const jobPosting = !isUpdate && openStatus && j.organization && datePosted ? {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: j.post_name || j.title,
    description: `${quickAnswer} Read the full notice on Tripura Index: ${pageUrl}`,
    ...(j.advertisement_no ? { identifier: { '@type': 'PropertyValue', name: j.organization, value: j.advertisement_no } } : {}),
    datePosted,
    ...(validThrough ? { validThrough } : {}),
    hiringOrganization: { '@type': 'Organization', name: j.organization },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        ...(j.location ? { streetAddress: j.location } : {}),
        ...(j.district_slug ? { addressLocality: String(j.district_slug).replaceAll('-', ' ') } : {}),
        addressRegion: 'Tripura',
        addressCountry: 'IN',
      },
    },
    applicantLocationRequirements: { '@type': 'Country', name: 'India' },
    directApply: false,
    url: pageUrl,
  } : null;
  return (
    <article className="site-page container-x max-w-4xl py-8 md:py-10">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${pageUrl}#webpage`,
        name: j.title, url: pageUrl, inLanguage: bn ? 'bn-IN' : 'en-IN',
        isPartOf: { '@id': websiteId }, publisher: { '@id': organizationId },
        dateModified: publicationDate(j.updated_at) || publicationDate(j.last_verified_at) || undefined,
        ...(source ? { citation: source } : {}),
      }} />
      <JsonLd data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Jobs', path: '/jobs' }, { name: j.title, path }])} />
      {jobPosting && <JsonLd data={jobPosting} />}
      {faqs.length > 0 && <JsonLd data={faqPage(faqs)} />}
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'চাকরি' : 'Jobs', href: '/jobs' }, { label: j.title }]} />
      <p className="ui-eyebrow capitalize">{j.job_type} · {(isUpdate ? j.notice_type : j.computed_status || j.status || '').replaceAll('-', ' ')}</p>
      <h1 className="ui-title mt-3">{bn && j.title_bn ? j.title_bn : j.title}</h1>
      <p className="ui-meta mt-3">
        {j.organization && <span>{j.organization}</span>}
        {j.deadline && <time dateTime={j.deadline} className="font-medium text-[var(--accent)]">{bn ? 'শেষ তারিখ' : 'Deadline'} {fmtDate(j.deadline)}</time>}
        {(j.updated_at || j.last_verified_at) && <span>{bn ? 'সর্বশেষ হালনাগাদ' : 'Last updated'} {fmtDate(j.updated_at || j.last_verified_at)}</span>}
      </p>
      <div className="mt-5 max-w-3xl rounded-[2px] border border-[var(--rule)] border-l-[3px] border-l-[var(--accent)] bg-[var(--surface)] p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">{bn ? 'সংক্ষিপ্ত উত্তর' : 'Quick answer'}</p>
        <p className="mt-1.5 text-sm leading-relaxed">{quickAnswer}</p>
      </div>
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
      {faqs.length > 0 && (
        <section className="mt-10" aria-label={bn ? 'সাধারণ প্রশ্ন' : 'Frequently asked questions'}>
          <div className="ui-section-title"><h2>{bn ? 'সাধারণ প্রশ্ন' : 'Frequently asked questions'}</h2></div>
          <div className="ui-rows">
            {faqs.map(item => (
              <div key={item.question} className="py-4">
                <h3 className="text-[15px] font-semibold leading-snug">{item.question}</h3>
                <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}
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
