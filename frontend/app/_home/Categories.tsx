import JobCategories from '@/components/JobCategories';
import type { JobCategoryCounts } from '@/lib/job-categories';
import type { SectionProps } from './shared';

export default function Categories({ items, lang }: SectionProps<{ counts: JobCategoryCounts; totals?: JobCategoryCounts }>) {
  return <JobCategories counts={items[0]?.counts} totals={items[0]?.totals} lang={lang} />;
}
