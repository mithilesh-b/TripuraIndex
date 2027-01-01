'use client';

import { usePathname } from 'next/navigation';
import PageSkeleton, { type PageShape } from './PageSkeleton';

const newsFilters = new Set(['politics', 'education', 'employment', 'business', 'economy', 'public-safety', 'sports', 'culture', 'tourism', 'infrastructure', 'health', 'environment', 'technology', 'local-events', 'public-announcements', 'west-tripura', 'sepahijala', 'gomati', 'south-tripura', 'khowai', 'dhalai', 'unakoti', 'north-tripura']);

/** Shared by route boundaries, including category routes that share a detail segment. */
export default function PageLoading() {
  const pathname = usePathname() || '/';
  const [route, slug] = pathname.split('/').filter(Boolean);
  let shape: PageShape = 'resources';
  if (!route) shape = 'home';
  else if (route === 'news') shape = !slug || newsFilters.has(slug) ? 'news' : 'news-detail';
  else if (route === 'jobs') shape = !slug || ['government', 'private', 'apprenticeship', 'apprenticeships'].includes(slug) ? 'jobs' : 'job-detail';
  else if (route === 'advertisements') shape = slug ? 'ad-detail' : 'ads';
  else if (route === 'districts') shape = slug ? 'district' : 'districts';
  else if (route === 'explore-tripura') shape = 'explore';
  else if (route === 'recruitment-calendar') shape = 'calendar';
  else if (route === 'search' || route === 'account' || route === 'admin' || route === 'advertise') shape = route;
  else if (route === 'login') shape = 'auth';
  else if (route === 'register') shape = 'register';
  else if (route === 'forgot-password' || route === 'reset-password') shape = 'password';
  else if (route === 'editorial-policy') shape = 'policy';
  else if (route === 'auth' && slug === 'diagnostics') shape = 'diagnostics';
  else if (route === 'auth' || route === 'verify-email' || route === 'ask' || route === 'ask-tripura-index') shape = 'status';
  return <PageSkeleton shape={shape} />;
}
