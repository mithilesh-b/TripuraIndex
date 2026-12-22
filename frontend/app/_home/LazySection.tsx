'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '@/lib/i18n';
import { SectionSkeleton } from '@/components/Skeleton';

const views = {
  'job-categories': () => import('./Categories').then(module => module.default),
  jobs: () => import('./Dashboard').then(module => module.JobsPortal),
  'job-alerts': () => import('./Dashboard').then(module => module.JobAlerts),
  'district-links': () => import('./Dashboard').then(module => module.DistrictLinks),
  deadlines: () => import('./Recruitment').then(module => module.Deadlines),
  ads: () => import('./Advertising').then(module => module.default),
  education: () => import('./Resources').then(module => module.Education),
  schemes: () => import('./Resources').then(module => module.Schemes),
  districts: () => import('./Districts').then(module => module.default),
  events: () => import('./Events').then(module => module.default),
};

type Props = {
  section: keyof typeof views;
  lang: Lang;
  label: string;
};

export default function LazySection({ section, lang, label }: Props) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<ReactNode>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const target = placeholder.current;
    if (!target || failed) return;

    let disposed = false, loading = false, loaded = false;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function load() {
      if (disposed || loading) return;
      loading = true;
      controller = new AbortController();
      const { signal } = controller;
      const timeout = setTimeout(() => controller?.abort(), 20000);
      try {
        const [View, response] = await Promise.all([
          views[section](),
          fetch(`/api/home/${section}`, { signal, cache: 'no-store' }),
        ]);
        if (!response.ok) throw new Error('Feed unavailable');
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Invalid feed');
        if (!signal.aborted && !disposed) { loaded = true; setContent(<View items={rows} lang={lang} />); }
      } catch {
        if (!disposed && !loaded) setFailed(true);
      } finally {
        clearTimeout(timeout);
        loading = false;
      }
    }

    const refresh = () => { if (document.visibilityState === 'visible') load(); };
    const begin = () => {
      load();
      timer = setInterval(refresh, 60000);
      window.addEventListener('focus', refresh);
      document.addEventListener('visibilitychange', refresh);
    };
    const cleanup = () => {
      disposed = true;
      clearInterval(timer);
      controller?.abort();
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
    if (!('IntersectionObserver' in window)) {
      begin();
      return cleanup;
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        begin();
      }
    }, { rootMargin: '300px 0px' });
    observer.observe(target);
    return () => {
      observer.disconnect();
      cleanup();
    };
  }, [section, lang, failed]);

  if (content) return <div ref={placeholder}>{content}</div>;
  if (failed) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm" role="status">
        <span>{lang === 'bn' ? `${label} লোড করা যায়নি।` : `Couldn’t load ${label}.`}</span>
        <button className="font-medium text-[var(--accent)] underline" onClick={() => setFailed(false)}>
          {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }
  return (
    <div ref={placeholder}>
      <SectionSkeleton section={section} label={lang === 'bn' ? `${label} লোড হচ্ছে…` : `Loading ${label}…`} />
    </div>
  );
}
