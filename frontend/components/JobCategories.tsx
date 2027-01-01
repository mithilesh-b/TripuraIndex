import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, Award, Building2, ClipboardCheck, GraduationCap, IdCard, Landmark, ShieldCheck, Users } from 'lucide-react';
import { JOB_CATEGORIES, jobCategoryHref, type JobCategoryCounts } from '@/lib/job-categories';
import type { Lang } from '@/lib/i18n';

const icons = { 'tripura-government': Landmark, 'central-government': Building2, 'police-defence': ShieldCheck, teaching: GraduationCap, results: ClipboardCheck, 'admit-cards': IdCard, education: Award, private: Users };

export default function JobCategories({ counts, totals, lang = 'en', selected, icons: iconOverrides, arrow }: { counts?: JobCategoryCounts; totals?: JobCategoryCounts; lang?: Lang; selected?: string; icons?: Partial<Record<string, ReactNode>>; arrow?: ReactNode }) {
  const bn = lang === 'bn';
  const number = new Intl.NumberFormat(bn ? 'bn-IN' : 'en-IN');
  return (
    <section aria-labelledby="recruitment-categories-title" className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="recruitment-categories-title" className="recruitment-title">{bn ? 'প্রধান নিয়োগ বিভাগসমূহ' : 'Key Recruitment Categories'}</h2>
        <Link href="/jobs#job-listings" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent)] hover:underline">{bn ? 'সব বিজ্ঞপ্তি দেখুন' : 'View all notifications'}{arrow ?? <ArrowRight size={20} aria-hidden />}</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {JOB_CATEGORIES.map(category => {
          const Icon = icons[category.id];
          const total = totals?.[category.id];
          const count = total ?? counts?.[category.id];
          const label = total != null && category.unit === 'Active'
            ? bn ? 'বিজ্ঞপ্তি' : total === 1 ? 'notice' : 'notices'
            : bn ? category.unitBn : category.unit;
          return (
            <Link key={category.id} href={jobCategoryHref(category)} aria-current={selected === category.id ? 'page' : undefined}
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)] aria-[current=page]:border-[var(--accent)] aria-[current=page]:bg-[var(--surface-soft)]">
              {iconOverrides?.[category.id] ?? <Icon className="mt-0.5 shrink-0 text-[var(--accent)]" size={20} strokeWidth={1.8} aria-hidden />}
              <div className="min-w-0">
                <h3 className="text-sm font-semibold leading-snug group-hover:text-[var(--accent)]">{bn ? category.titleBn : category.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">{bn ? category.descriptionBn : category.description}</p>
                {typeof count === 'number' && <span className="mt-2 block text-xs font-medium text-[var(--accent)]">{`${number.format(count)} ${label}`}</span>}
              </div>
            </Link>
          );
        })}
      </div>
      {!counts && <p className="mt-3 text-xs text-[var(--muted)]">{bn ? 'এই মুহূর্তে সংখ্যা পাওয়া যাচ্ছে না।' : 'Counts are temporarily unavailable.'}</p>}
    </section>
  );
}
