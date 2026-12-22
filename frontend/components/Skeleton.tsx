import type { CSSProperties, ReactNode } from 'react';
import styles from './skeleton.module.css';
import homeStyles from '@/app/home.module.css';

/** Decorative shapes stay out of the accessibility tree; announce each region once. */
export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={`${styles.block} ${className}`} style={style} />;
}

export function LoadingRegion({ children, label, className = '' }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label || <><span className={styles.english}>Loading content…</span><span className={styles.bengali}>বিষয়বস্তু লোড হচ্ছে…</span></>}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

export function SkeletonText({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return <div className={`space-y-2.5 ${className}`}>{Array.from({ length: lines }, (_, i) => <Skeleton key={i} className="h-3.5" style={{ width: i === lines - 1 ? '67%' : i % 2 ? '92%' : '100%' }} />)}</div>;
}

export function SkeletonHeading() {
  return <div className="mb-1 flex items-center justify-between gap-6 border-b-2 border-[var(--rule)] pb-3"><Skeleton className="h-5 w-48 max-w-[65%]" /><Skeleton className="h-3 w-16" /></div>;
}

export function SkeletonRows({ count = 4, dates = false, roomy = false, lines = 2 }: { count?: number; dates?: boolean; roomy?: boolean; lines?: number }) {
  return <div className="divide-y divide-[var(--rule)]">{Array.from({ length: count }, (_, i) => (
    <div key={i} className={`flex items-start gap-4 ${roomy ? 'py-5' : 'py-4'}`}>
      {dates && <div className="w-16 shrink-0 space-y-2 border-r border-[var(--rule)] pr-3"><Skeleton className="mx-auto h-6 w-8" /><Skeleton className="mx-auto h-3 w-9" /></div>}
      <div className="min-w-0 flex-1"><SkeletonText lines={roomy ? 3 : lines} /><Skeleton className="mt-3 h-3 w-32 max-w-[60%]" /></div>
    </div>
  ))}</div>;
}

export function SkeletonCards({ count = 6, kind = 'news' }: { count?: number; kind?: 'news' | 'jobs' | 'ads' | 'events' }) {
  return <div className={`grid ${kind === 'jobs' ? 'gap-4 lg:grid-cols-2' : kind === 'events' ? 'gap-4 md:grid-cols-2' : 'gap-5 sm:grid-cols-2 lg:grid-cols-3'}`}>{Array.from({ length: count }, (_, i) => (
    <div key={i} className="overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--surface)]">
      {(kind === 'ads' || kind === 'news') && <Skeleton className="aspect-video w-full !rounded-none" />}
      <div className="flex gap-4 p-4 md:p-5">
        {kind === 'jobs' && <div className="w-14 shrink-0 space-y-2 border-r border-[var(--rule)] pr-3"><Skeleton className="h-6 w-8" /><Skeleton className="h-3 w-9" /></div>}
        <div className="min-w-0 flex-1"><Skeleton className="mb-3 h-3 w-24" /><SkeletonText lines={2} /><SkeletonText className="mt-4" lines={2} /><Skeleton className="mt-4 h-3 w-32 max-w-[70%]" /></div>
      </div>
    </div>
  ))}</div>;
}

/** Use the actual map's aspect ratio to avoid a jump when the SVG arrives. */
export function DistrictMapPlaceholder({ compact = false }: { compact?: boolean }) {
  return <div>
    <div className="mb-3 flex flex-wrap gap-2"><Skeleton className="h-9 w-full sm:flex-1" /><div className="flex gap-2"><Skeleton className="h-9 w-9 !rounded-full" /><Skeleton className="h-9 w-9 !rounded-full" /><Skeleton className="h-9 w-20 !rounded-full" /></div></div>
    <div className={compact ? 'mx-auto max-w-[410px]' : ''}><MapCanvasPlaceholder className={compact ? 'aspect-[600/640]' : 'aspect-[820/640]'} /></div>
    <Skeleton className="mt-3 h-3 w-3/4" />{!compact && <Skeleton className="mt-2 h-3 w-full" />}
  </div>;
}

export function MapCanvasPlaceholder({ className = 'h-[480px]' }: { className?: string }) {
  return <div className={`${styles.map} ${className}`}><div className={styles.mapShape} /><div className="absolute left-4 top-4 space-y-2"><Skeleton className="h-8 w-8" /><Skeleton className="h-8 w-8" /></div><Skeleton className="absolute bottom-4 left-4 h-3 w-40" /></div>;
}

export function CalendarPlaceholder({ days = 35 }: { days?: number }) {
  return <div><div className="mb-3 flex gap-2">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-3 flex-1" />)}</div><div className="grid grid-cols-7 gap-1">{Array.from({ length: days }, (_, i) => <div key={i} className="min-h-[74px] rounded-md border border-[var(--rule)] p-1.5"><Skeleton className="h-3 w-4" />{i % 4 === 1 && <Skeleton className="mt-3 h-3 w-full" />}</div>)}</div></div>;
}

export function JobCategoriesPlaceholder() {
  return <div><Skeleton className="mb-4 h-7 w-80 max-w-full" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="flex gap-3 rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-4"><Skeleton className="size-5"/><div className="flex-1"><Skeleton className="h-5 w-4/5" /><SkeletonText className="mt-2" lines={2} /><Skeleton className="mt-2 h-3 w-20" /></div></div>)}</div></div>;
}

export type HomeSection = 'jobs' | 'job-alerts' | 'latest-news' | 'district-links' | 'job-categories' | 'deadlines' | 'ads' | 'stories' | 'education' | 'schemes' | 'districts' | 'events';

export function SectionSkeleton({ section, label }: { section: HomeSection; label?: string }) {
  if (section === 'job-categories') return <LoadingRegion label={label}><JobCategoriesPlaceholder /></LoadingRegion>;
  if (section === 'jobs') return (
    <LoadingRegion label={label}>
      <Skeleton className="h-8 w-64 max-w-full" />
      <div className="my-5 flex gap-4 border-b border-[var(--rule)] pb-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-4 flex-1" />)}
      </div>
      <div className={homeStyles.jobCards}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={homeStyles.jobCard}>
            <Skeleton className={`${homeStyles.jobIcon} !rounded-lg`} />
            <div className="space-y-2">
              <SkeletonText lines={2} />
              <Skeleton className="h-3 w-3/4" />
            </div>
            <div className={homeStyles.jobFacts}><Skeleton className="h-3 w-24 max-w-full" /></div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
  if (section === 'district-links') return <LoadingRegion label={label}><ShortcutRowPlaceholder /></LoadingRegion>;
  if (section === 'job-alerts' || section === 'latest-news') return <LoadingRegion label={label} className="h-full rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5"><Skeleton className="mb-5 h-6 w-40 !rounded-full"/><SkeletonRows count={4} lines={2}/>{section==='job-alerts'&&<Skeleton className="mt-4 h-10 w-full"/>}</LoadingRegion>;
  return <LoadingRegion label={label} className="min-w-0">
    {section === 'ads' ? <>
      <Skeleton className="mx-auto mb-3 h-3 w-40" />
      <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 sm:gap-5 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-square min-[375px]:max-[500px]:aspect-[4/5]" />)}</div>
      <div className="mt-4 flex flex-col gap-4 rounded-md bg-[var(--surface-soft)] p-5 md:flex-row md:items-center"><div className="flex-1"><Skeleton className="h-5 w-64 max-w-full" /><Skeleton className="mt-3 h-3.5 w-96 max-w-full" /></div><Skeleton className="h-10 w-40" /></div>
    </> : <>
      <SkeletonHeading />
      {section === 'districts' ? <div className="mt-6 grid items-start gap-8 lg:grid-cols-2"><div className="rounded-lg bg-[var(--surface-soft)] p-3 md:p-5"><DistrictMapPlaceholder compact /></div><SkeletonRows count={8} lines={1} /></div>
        : section === 'stories' ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="flex min-h-48 flex-col rounded-2xl border border-[var(--rule)] bg-[var(--surface-soft)] p-3"><Skeleton className="aspect-[16/10] w-full"/><Skeleton className="mb-5 mt-2 h-3 w-24"/><SkeletonText lines={3} /><Skeleton className="mt-3 h-3 w-24" /></div>)}</div>
        : <><SkeletonRows count={section === 'deadlines' ? 4 : 3} dates={section === 'deadlines'} roomy={section === 'events'} />{section === 'deadlines' && <div className="mt-3 space-y-6 border-t border-[var(--rule)] pt-5"><Skeleton className="h-4 w-44" /><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-36" /></div>}</>}
    </>}
  </LoadingRegion>;
}

export function TopStoriesSkeleton() {
  return <LoadingRegion><div className="grid min-h-[340px] gap-6 rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-6 sm:grid-cols-[1.1fr_1fr]"><div className="flex flex-col justify-center"><Skeleton className="mb-5 h-7 w-32 !rounded-full"/><Skeleton className="h-8 w-full"/><Skeleton className="mt-3 h-8 w-4/5"/><SkeletonText className="mt-5"/><Skeleton className="mt-6 h-3 w-40"/><Skeleton className="mt-7 h-4 w-28"/></div><div><Skeleton className="aspect-[4/3] w-full sm:aspect-square"/><Skeleton className="mt-2 h-3 w-36"/></div></div></LoadingRegion>;
}

function ShortcutRowPlaceholder() {
  return <div className="flex flex-wrap items-center gap-2">
    <div className="basis-full lg:basis-[110px]"><Skeleton className="h-5 w-24" /></div>
    {Array.from({length:8},(_,i)=><Skeleton key={i} className="h-8 w-20 !rounded-full" />)}
  </div>;
}

export function HomeSkeleton() {
  return <div className="container-x flex flex-col gap-10 pt-5 md:gap-12 md:pt-8">
    <div className="grid gap-6 lg:grid-cols-[2.05fr_1fr]">
      <TopStoriesSkeleton />
      <SectionSkeleton section="job-alerts" />
      <div className={`${homeStyles.jobColumn} min-w-0`}>
        <SectionSkeleton section="jobs" />
        <div className={`${homeStyles.panel} ${homeStyles.shortcuts}`}>
          <nav aria-hidden="true"><ShortcutRowPlaceholder /></nav>
          <div><SectionSkeleton section="district-links" /></div>
        </div>
      </div>
      <div className={homeStyles.sidebar}><SectionSkeleton section="latest-news" /></div>
    </div>
    <SectionSkeleton section="job-categories" />
    <SectionSkeleton section="deadlines" />
    <SectionSkeleton section="ads" /><SectionSkeleton section="stories" />
    <div className="grid gap-8 md:grid-cols-2"><SectionSkeleton section="education" /><SectionSkeleton section="schemes" /></div>
    <SectionSkeleton section="districts" />
  </div>;
}
