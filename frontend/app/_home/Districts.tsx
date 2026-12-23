import Link from 'next/link';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import RotateCcwIcon from '@hugeicons/core-free-icons/RotateCcwIcon';
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import DistrictMap from '@/components/DistrictMap';
import Icon from '@/components/Icon';
import { Heading, type SectionProps } from './shared';
import { t } from '@/lib/i18n';
import styles from '../home.module.css';

type District = {
  id: string;
  slug: string;
  name: string;
  name_bn?: string;
  headquarters: string;
  news_count: number;
  jobs_count: number;
};

export default function Districts({ items: districts, lang }: SectionProps<District>) {
  const bn = lang === 'bn';
  const viewAll = bn ? 'সব দেখুন' : 'View all';
  return (
    <section>
      <Heading title={t(lang, 'explore')} href="/districts" link={viewAll} />
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-2">
        <div className="overflow-auto rounded-lg bg-slate-50 p-3 md:p-5 dark:bg-slate-800"><DistrictMap lang={lang} compact searchIcon={<Icon icon={Search01Icon} size={15} />} resetIcon={<Icon icon={RotateCcwIcon} size={13} />} /></div>
        <div className={styles.rows}>
          {districts.map(district => (
            <Link key={district.id} href={`/districts/${district.slug}`} className="flex items-center justify-between gap-2 py-3">
              <div>
                <h3 className="font-semibold">{bn && district.name_bn ? district.name_bn : district.name}</h3>
                <p className={styles.meta}>{district.headquarters}</p>
              </div>
              <span className="ml-auto text-right text-[13px] text-[var(--muted)]">
                {district.news_count} {bn ? 'খবর' : 'news'} · {district.jobs_count} {bn ? 'চাকরি' : 'jobs'}
              </span>
              <Icon icon={ArrowRight01Icon} size={15} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
