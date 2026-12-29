'use client';

import { useEffect, useRef, useState, type ComponentType } from 'react';
import type { Lang } from '@/lib/i18n';
import { useApi } from '@/lib/swr';
import { HomeSectionSkeleton } from './HomeSkeletons';

type ViewComponent = ComponentType<{ items: any[]; lang: Lang }>;

const views = {
  'job-categories': () => import('./Categories').then(module => module.default as unknown as ViewComponent),
  jobs: () => import('./Dashboard').then(module => module.JobsPortal as unknown as ViewComponent),
  'job-alerts': () => import('./Dashboard').then(module => module.JobAlerts as unknown as ViewComponent),
  deadlines: () => import('./Recruitment').then(module => module.Deadlines as unknown as ViewComponent),
  ads: () => import('./Advertising').then(module => module.default as unknown as ViewComponent),
  'ads-square': () => import('./Advertising').then(module => module.SquareAdvertising as unknown as ViewComponent),
  education: () => import('./Resources').then(module => module.Education as unknown as ViewComponent),
  schemes: () => import('./Resources').then(module => module.Schemes as unknown as ViewComponent),
  districts: () => import('./Districts').then(module => module.default as unknown as ViewComponent),
  events: () => import('./Events').then(module => module.default as unknown as ViewComponent),
} satisfies Record<string, () => Promise<ViewComponent>>;

type Props = {
  section: keyof typeof views;
  lang: Lang;
  label: string;
  hideSkeleton?: boolean;
};

export default function LazySection({ section, lang, label, hideSkeleton = false }: Props) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [View, setView] = useState<ViewComponent | null>(null);
  const [importFailed, setImportFailed] = useState(false);

  // Fetch only after the section approaches the viewport. SWR then dedupes,
  // caches, revalidates on focus/reconnect and refreshes every 60 seconds.
  const feed = useApi<unknown[]>(visible ? `/api/home/${section}` : null, {
    refreshInterval: 60000,
    dedupingInterval: 30000,
    revalidateOnFocus: true,
  });

  useEffect(() => {
    const target = placeholder.current;
    if (!target) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setVisible(true);
      }
    }, { rootMargin: '300px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || View || importFailed) return;
    let active = true;
    views[section]()
      .then(module => { if (active) setView(() => module); })
      .catch(() => { if (active) setImportFailed(true); });
    return () => { active = false; };
  }, [visible, section, View, importFailed]);

  const items = Array.isArray(feed.data) ? feed.data : null;
  const invalidFeed = feed.data !== undefined && !Array.isArray(feed.data);
  const failed = importFailed || ((feed.error || invalidFeed) && !items);

  if (items && View) return <div ref={placeholder}><View items={items} lang={lang} /></div>;
  if (failed) {
    return (
      <div ref={placeholder} className="flex flex-wrap items-center gap-3 text-sm" role="status">
        <span>{lang === 'bn' ? `${label} লোড করা যায়নি।` : `Couldn’t load ${label}.`}</span>
        <button
          className="font-medium text-[var(--accent)] underline"
          onClick={() => {
            if (importFailed) setImportFailed(false);
            if (feed.error || invalidFeed) void feed.mutate();
          }}
        >
          {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }
  return (
    <div ref={placeholder}>
      {hideSkeleton ? null : <HomeSectionSkeleton section={section} label={lang === 'bn' ? `${label} লোড হচ্ছে…` : `Loading ${label}…`} />}
    </div>
  );
}
