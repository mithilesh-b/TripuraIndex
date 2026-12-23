import Link from 'next/link';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import { fmtDate } from '@/lib/api';
import { Heading, titleFor, type Item, type SectionProps } from './shared';
import Icon from '@/components/Icon';
import { t } from '@/lib/i18n';
import { JOB_FILTER_CATEGORIES } from '@/lib/job-categories';
import styles from '../home.module.css';

type Job = Item & {
  organization?: string;
  job_type: string;
  deadline?: string;
  computed_status?: string;
};

type Deadline = Item & { date: string; organization?: string };

export function Jobs({ items: jobs, lang }: SectionProps<Job>) {
  const bn = lang === 'bn';
  return (
    <section>
      <Heading title={bn ? 'চাকরি ও নিয়োগ' : 'Jobs & recruitment'} href="/jobs" link={bn ? 'সব চাকরি' : 'All jobs'} />
      <form action="/jobs#job-listings" className="mt-4 flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-xs font-medium">{bn ? 'নিয়োগ বিভাগ' : 'Recruitment category'}<select name="category" className="input mt-1.5 !rounded-full !py-2 text-sm"><option value="">{bn ? 'সব বিভাগ' : 'All Categories'}</option>{JOB_FILTER_CATEGORIES.map(category => <option key={category.id} value={category.id}>{bn ? category.titleBn : category.option}</option>)}</select></label>
        <button className="btn btn-teal !py-2 text-sm">{bn ? 'দেখুন' : 'Browse'}</button>
      </form>
      <ul className={styles.rows}>
        {jobs.map(job => (
          <li key={job.id}>
            <Link href={`/jobs/${job.slug}`} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <h3 className="text-[15px] font-medium leading-relaxed">{titleFor(job, lang)}</h3>
                <div className={`mt-1 ${styles.meta}`}>
                  {job.organization && <span>{job.organization}</span>}
                  <span>{t(lang, job.job_type === 'private' ? 'private' : 'govt')}</span>
                  {job.computed_status === 'closed' ? <span>{t(lang, 'closed')}</span> : job.deadline && (
                    <time dateTime={job.deadline} className="font-medium text-[var(--accent)]">{t(lang, 'deadline')} {fmtDate(job.deadline)}</time>
                  )}
                </div>
              </div>
              <Icon icon={ArrowRight01Icon} size={16} className="shrink-0 text-[var(--muted)]" />
            </Link>
          </li>
        ))}
      </ul>
      {!jobs.length && <p className="py-4 text-sm text-[var(--muted)]">{bn ? 'নতুন নিয়োগের বিজ্ঞপ্তি নেই।' : 'No new recruitment notices.'}</p>}
    </section>
  );
}

export function Deadlines({ items: deadlines, lang }: SectionProps<Deadline>) {
  const bn = lang === 'bn';
  const categories = [
    [t(lang, 'govJobs'), '/jobs/government'],
    [t(lang, 'privJobs'), '/jobs/private'],
    [t(lang, 'appr'), '/jobs/apprenticeships'],
  ];
  return (
    <section className={styles.deadlines}>
      <Heading title={bn ? 'আবেদনের শেষ তারিখ' : 'Upcoming deadlines'} href="/recruitment-calendar" link={bn ? 'ক্যালেন্ডার' : 'Calendar'} />
      <ul className={`${styles.rows} ${styles.deadlineRows}`}>
        {deadlines.map(event => (
          <li key={event.id}>
            <Link href={`/jobs/${event.slug}`} className="flex items-center gap-3 py-2.5">
              <time dateTime={event.date} className="w-12 shrink-0 border-r border-[var(--rule)] pr-2 text-center text-[var(--accent)]">
                <span className="block text-lg font-semibold">{new Date(event.date).toLocaleDateString(bn ? 'bn-IN' : 'en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' })}</span>
                <span className="block text-xs font-medium uppercase">{new Date(event.date).toLocaleDateString(bn ? 'bn-IN' : 'en-IN', { month: 'short', timeZone: 'Asia/Kolkata' })}</span>
              </time>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">{event.title}</h3>
                <p className={styles.meta}>{event.organization}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {!deadlines.length && <p className="py-4 text-sm text-[var(--muted)]">{bn ? 'আসন্ন সময়সীমা নেই।' : 'No upcoming deadlines.'}</p>}
      <nav aria-label={t(lang, 'jobs')} className={styles.deadlineLinks}>
        {categories.map(([title, href]) => (
          <Link key={href} href={href} className="ui-chip">
            {title}<Icon icon={ArrowRight01Icon} size={12} className="text-[var(--accent)]" />
          </Link>
        ))}
      </nav>
    </section>
  );
}
