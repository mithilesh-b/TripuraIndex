import { CalendarPlaceholder, DistrictMapPlaceholder, HomeSkeleton, JobCategoriesPlaceholder, LoadingRegion, MapCanvasPlaceholder, Skeleton, SkeletonCards, SkeletonHeading, SkeletonRows, SkeletonText } from './Skeleton';

export type PageShape = 'home' | 'news' | 'jobs' | 'news-detail' | 'job-detail' | 'ad-detail' | 'ads' | 'resources' | 'search' | 'districts' | 'district' | 'explore' | 'calendar' | 'account' | 'admin' | 'auth' | 'register' | 'password' | 'status' | 'diagnostics' | 'policy' | 'advertise';

function Intro({ crumb = true, subtitle = true }: { crumb?: boolean; subtitle?: boolean }) {
  return <>{crumb && <Skeleton className="mb-5 h-4 w-44" />}<Skeleton className="h-3 w-24" /><Skeleton className="mt-3 h-7 w-[21rem] max-w-[85%] md:h-8" />{subtitle && <SkeletonText className="mt-4 max-w-2xl" lines={2} />}</>;
}

function Filters({ count = 3 }: { count?: number }) {
  return <div className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-[var(--rule)] bg-[var(--surface-soft)] p-3 md:p-4">{Array.from({ length: count }, (_, i) => <Skeleton key={i} className={`h-11 !rounded-full ${i === 0 ? 'min-w-40 flex-1 sm:max-w-xs' : 'w-28 max-w-full sm:w-40'}`} />)}</div>;
}

function Chips({ count = 5 }: { count?: number }) {
  return <div className="mt-6 flex flex-wrap gap-2">{Array.from({ length: count }, (_, i) => <Skeleton key={i} className="h-9 !rounded-full" style={{ width: [86, 112, 94, 136, 106][i % 5] }} />)}</div>;
}

function FormFields({ count = 3 }: { count?: number }) {
  return <div className="space-y-5">{Array.from({ length: count }, (_, i) => <div key={i}><Skeleton className="mb-2 h-3.5 w-24" /><Skeleton className="h-12 w-full !rounded-xl" /></div>)}<Skeleton className="h-11 w-36 !rounded-full" /></div>;
}

export function StatusSkeleton({ label }: { label?: string }) {
  return <div className="site-page container-x py-8"><LoadingRegion label={label} className="ui-status-panel"><Skeleton className="mx-auto h-16 w-16 !rounded-2xl" /><Skeleton className="mx-auto mt-6 h-6 w-56 max-w-full" /><SkeletonText className="mx-auto mt-4 max-w-xs" lines={2} /></LoadingRegion></div>;
}

export default function PageSkeleton({ shape = 'resources' }: { shape?: PageShape }) {
  if (shape === 'home') return <HomeSkeleton />;
  if (shape === 'status') return <StatusSkeleton />;
  if (shape === 'auth' || shape === 'register' || shape === 'password') return <LoadingRegion className="site-page container-x py-8 md:py-14"><div className="mx-auto grid max-w-5xl overflow-hidden rounded-[18px] border border-[var(--rule)] bg-[var(--surface)] lg:grid-cols-[1fr_1.05fr]"><aside className="hidden bg-[var(--surface-soft)] p-10 lg:block"><Skeleton className="h-16 w-16 !rounded-2xl" /><SkeletonText className="mt-8" lines={2} /><div className="mt-8 space-y-8">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}</div><Skeleton className="mt-20 h-3 w-44" /></aside><div className="p-6 sm:p-10"><Skeleton className="mx-auto mb-6 h-14 w-14 lg:hidden" /><Intro crumb={false} /><div className="mt-7"><FormFields count={shape === 'register' ? 4 : shape === 'password' ? 1 : 2} /></div>{shape !== 'password' && <div className="mt-6 space-y-3 border-t border-[var(--rule)] pt-6"><Skeleton className="h-11 w-full !rounded-full" /><Skeleton className="h-11 w-full !rounded-full" /></div>}<Skeleton className="mx-auto mt-6 h-3 w-52 max-w-full" /></div></div></LoadingRegion>;

  const detail = shape === 'news-detail' || shape === 'job-detail' || shape === 'ad-detail';
  const narrow = detail || shape === 'search' || shape === 'policy' ? 'max-w-4xl' : shape === 'account' ? 'max-w-5xl' : shape === 'diagnostics' ? 'max-w-3xl' : '';
  return <LoadingRegion className={`site-page container-x py-8 md:py-10 ${narrow}`}>
    {shape === 'district' ? <div className="grid items-start gap-10 lg:grid-cols-[1fr_360px]"><div className="min-w-0"><Intro /><div className="mt-6 grid grid-cols-2 gap-3 border-y border-[var(--rule)] py-4 sm:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <div key={i}><Skeleton className="mx-auto h-6 w-10" /><Skeleton className="mx-auto mt-3 h-3 w-20 max-w-full" /></div>)}</div><Filters count={4} /><div className="mt-12"><SkeletonHeading /><div className="mt-5"><SkeletonCards count={2} /></div></div><div className="mt-12"><SkeletonHeading /><SkeletonCards kind="jobs" count={2} /></div></div><aside className="rounded-lg bg-[var(--surface-soft)] p-4"><DistrictMapPlaceholder compact /></aside></div> : <>
      <Intro crumb={shape !== 'admin' && shape !== 'account'} subtitle={shape !== 'ad-detail'} />
      {shape === 'jobs' && <div className="mt-8"><JobCategoriesPlaceholder /></div>}
      {shape === 'news' || shape === 'jobs' ? <><Chips count={shape === 'news' ? 12 : 5} /><Filters count={shape === 'news' ? 2 : 3} /><div className="mt-10"><SkeletonCards kind={shape} /></div></>
        : detail ? <><Skeleton className="mt-4 h-3 w-64 max-w-full" />{shape === 'ad-detail' && <Skeleton className="mt-6 aspect-video w-full" />}<div className="mt-8"><SkeletonHeading /><SkeletonRows count={shape === 'job-detail' ? 9 : 3} /></div><div className="mt-5 flex flex-wrap gap-3"><Skeleton className="h-11 w-44 !rounded-full" /><Skeleton className="h-11 w-28 !rounded-full" /></div>{shape === 'news-detail' && <div className="mt-12"><SkeletonHeading /><div className="mt-6"><SkeletonCards count={3} /></div></div>}</>
        : shape === 'districts' ? <><div className="mt-10 grid items-start gap-8 lg:grid-cols-2"><div className="rounded-lg bg-[var(--surface-soft)] p-3 md:p-5"><DistrictMapPlaceholder /></div><SkeletonRows count={8} /></div><div className="mt-10"><SkeletonHeading /><SkeletonRows count={2} roomy /></div></>
        : shape === 'explore' ? <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_340px]"><div><Chips /><div className="mt-3"><MapCanvasPlaceholder /></div><Skeleton className="mt-3 h-3 w-3/4" /></div><div className="h-fit rounded-2xl border border-[var(--rule)] p-5 lg:mt-6"><SkeletonText lines={3} /></div></div>
        : shape === 'calendar' ? <><Filters count={6} /><Skeleton className="mt-4 h-3 w-2/3" /><div className="mt-6"><Skeleton className="mb-4 h-9 w-64" /><CalendarPlaceholder /></div><div className="mt-12"><SkeletonHeading /><div className="mt-6"><SkeletonCards kind="events" count={4} /></div></div></>
        : shape === 'account' ? <div className="mt-8 grid gap-5 md:grid-cols-2"><div className="rounded-2xl border border-[var(--rule)] p-6"><Skeleton className="mb-6 h-5 w-24" /><FormFields /><SkeletonRows count={2} /></div><div className="space-y-5"><div className="rounded-2xl border border-[var(--rule)] p-6"><Skeleton className="mb-5 h-5 w-52 max-w-full" />{Array.from({ length: 8 }, (_, i) => <div key={i} className="mb-3 flex gap-3"><Skeleton className="h-4 w-4" /><Skeleton className="h-4 w-40" /></div>)}<Skeleton className="mt-5 h-10 w-36 !rounded-full" /></div><div className="rounded-2xl border border-[var(--rule)] p-6"><FormFields count={2} /></div></div></div>
        : shape === 'admin' ? <><div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 7 }, (_, i) => <div key={i} className="rounded-2xl border border-[var(--rule)] p-4"><Skeleton className="h-3 w-24 max-w-full" /><Skeleton className="mt-3 h-7 w-12" /></div>)}</div><div className="mt-6 rounded-2xl border border-[var(--rule)] p-5"><SkeletonHeading /><div className="mt-5 grid gap-3 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="rounded-xl border border-[var(--rule)] p-3"><SkeletonText lines={3} /></div>)}</div></div><div className="mt-10"><SkeletonHeading /><SkeletonRows count={4} roomy /></div></>
        : shape === 'ads' ? <><Filters /><div className="mt-10"><SkeletonCards kind="ads" /></div></>
        : shape === 'search' ? <><Filters /><Chips /><div className="mt-10"><SkeletonRows count={5} roomy /></div></>
        : shape === 'diagnostics' ? <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--rule)]"><div className="flex gap-5 bg-[var(--surface-soft)] p-4"><Skeleton className="h-4 flex-1" /><Skeleton className="h-4 w-20" /><Skeleton className="h-4 flex-1" /></div>{Array.from({ length: 9 }, (_, i) => <div key={i} className="flex gap-5 border-t border-[var(--rule)] p-4"><Skeleton className="h-4 flex-1" /><Skeleton className="h-4 w-20" /><Skeleton className="h-4 flex-1" /></div>)}</div>
        : shape === 'advertise' ? <div className="mt-8 max-w-2xl rounded-2xl border border-[var(--rule)] p-6"><FormFields count={6} /></div>
        : <div className="mt-10">{shape === 'policy' ? <div className="max-w-3xl space-y-8">{Array.from({ length: 4 }, (_, i) => <div key={i}><Skeleton className="mb-4 h-5 w-44" /><SkeletonText lines={4} /></div>)}</div> : <SkeletonRows count={5} roomy />}</div>}
    </>}
  </LoadingRegion>;
}
