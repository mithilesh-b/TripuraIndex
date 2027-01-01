'use client';

import { useState } from 'react';
import PageSkeleton from '@/components/PageSkeleton';
import IngestionPanel from '@/components/IngestionPanel';
import { LoadingRegion, SkeletonRows } from '@/components/Skeleton';
import { JOB_FILTER_CATEGORIES } from '@/lib/job-categories';
import { ApiError, apiFetcher, useApi } from '@/lib/swr';

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));

export default function Page() {
  const overview = useApi<any>(API + '/api/admin/overview', { authenticated: true });
  const moderation = useApi<any>(API + '/api/admin/moderation', { authenticated: true });
  const [msg, setMsg] = useState('');
  const [seo, setSeo] = useState<any>(null);
  const [manual, setManual] = useState<any>({});
  const data = overview.data;
  const mod = moderation.data;
  const status = overview.error instanceof ApiError ? overview.error.status : 0;
  const loadError = overview.error && !data
    ? (status === 401 || status === 403
      ? 'Admin login required. Login with an admin account.'
      : overview.error.message || 'Could not load the dashboard. Please retry.')
    : '';

  async function load() {
    await Promise.all([overview.mutate(), moderation.mutate()]);
  }

  async function act(url: string, body: any) {
    setMsg('Working…');
    try {
      const result = await apiFetcher<any>(API + url, { method: 'POST', body, authenticated: true });
      setMsg(JSON.stringify(result).slice(0, 700));
    } catch (error) {
      setMsg(error instanceof Error ? error.message : 'Could not complete the request.');
    }
    await load();
  }

  async function auditSeo() {
    try {
      const result = await apiFetcher<any>(API + '/api/admin/seo-audit', { authenticated: true });
      setSeo(result);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : 'Could not run the SEO audit.');
    }
  }

  if (loadError) {
    return (
      <div className="container-x py-12">
        <h1 className="ui-title">Admin Dashboard</h1>
        <p className="mt-3" role="alert">{loadError}</p>
        <div className="mt-4 flex gap-3">
          <button className="btn btn-teal" onClick={() => void overview.mutate()}>Retry</button>
          <a href="/login" className="btn">Login</a>
        </div>
      </div>
    );
  }
  if (!data) return <PageSkeleton shape="admin" />;

  const cov = data.translation_coverage || {};
  return (
    <div className="site-page container-x py-8 md:py-10">
      <p className="ui-eyebrow">Administration</p>
      <h1 className="ui-title mt-2">Operations Dashboard</h1>
      <p className="text-[var(--muted)] text-sm">Sources, moderation, advertisements, recruitment calendar, translations and SEO. Role-protected.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
        {[['News', data.news], ['Pending news', data.pending_news], ['Jobs', data.jobs], ['Pending jobs', data.pending_jobs], ['Calendar events', data.calendar_events], ['Ads pending', data.ads_pending], ['Ads active', data.ads_active]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent p-4">
            <small className="text-[var(--muted)]">{k}</small>
            <b className="block text-2xl">{v}</b>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent p-5 mt-6">
        <h2 className="font-semibold">Bengali translation coverage</h2>
        <div className="grid md:grid-cols-3 gap-3 mt-3">
          {Object.entries(cov).map(([k, v]: any) => (
            <div key={k} className="border rounded-xl p-3">
              <b className="capitalize">{k}</b>
              <div className="h-2 bg-[var(--accent-soft)] rounded mt-2"><div className="h-2 bg-secondary rounded" style={{ width: `${v.pct}%` }} /></div>
              <small className="text-[var(--muted)]">{v.translated}/{v.total} ({v.pct}%) · pending {v.pending}</small>
            </div>
          ))}
        </div>
        <button className="btn !bg-teal-700 hover:!bg-teal-800 text-sm mt-3" onClick={() => void act('/api/admin/translate-pending', {})}>Run translation pipeline (needs AI key)</button>
      </div>

      <div className="flex flex-wrap gap-2 mt-6">
        <button className="btn !bg-teal-700 hover:!bg-teal-800 text-sm" onClick={() => void act('/api/admin/collect-all', {})}>Run all collectors</button>
        <button className="btn text-sm" onClick={() => void act('/api/admin/sync-calendar', {})}>Sync recruitment calendar</button>
        <button className="btn text-sm" onClick={() => void auditSeo()}>Run SEO audit</button>
      </div>

      {msg && <p className="text-sm bg-[var(--accent-soft)] text-[var(--accent)] p-3 rounded-xl mt-4 break-all" role="status">{msg}</p>}

      <IngestionPanel />

      <h2 className="text-lg font-semibold tracking-tight mt-10">Moderation queue</h2>
      {moderation.isLoading && !mod ? (
        <LoadingRegion label="Loading moderation queue…"><SkeletonRows count={3} /></LoadingRegion>
      ) : moderation.error && !mod ? (
        <p className="mt-4 text-sm" role="alert">Could not load moderation. <button onClick={() => void moderation.mutate()} className="text-[var(--accent)] underline">Retry</button></p>
      ) : mod && [['news', mod.news], ['jobs', mod.jobs], ['ads', mod.ads]].map(([kind, items]: any) => (
        <div key={kind} className="mt-4">
          <b className="capitalize">{kind} ({items?.length || 0})</b>
          {items?.map((x: any) => (
            <div key={x.id} className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent p-3 mt-2 flex justify-between gap-3">
              <span className="text-sm">{x.title || x.name} <small className="text-[var(--muted)]">{x.slug}</small></span>
              <span className="flex gap-2 shrink-0">
                <button className="btn !bg-teal-700 hover:!bg-teal-800 text-xs !py-1" onClick={() => void act('/api/admin/moderate', { kind, slug: x.slug, action: 'approve' })}>Approve</button>
                <button className="btn text-xs !py-1" onClick={() => void act('/api/admin/moderate', { kind, slug: x.slug, action: 'reject' })}>Reject</button>
              </span>
            </div>
          ))}
        </div>
      ))}

      <h2 className="text-lg font-semibold tracking-tight mt-10">Add verified record manually</h2>
      <form className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent p-5 grid gap-2 mt-3" onSubmit={e => { e.preventDefault(); void act('/api/admin/manual', manual); }}>
        <select className="input" onChange={e => setManual({ ...manual, kind: e.target.value })}>
          <option value="news">News</option>
          <option value="job">Job</option>
          <option value="education">Education</option>
          <option value="scheme">Scheme</option>
        </select>
        {manual.kind === 'job' && (
          <label className="text-sm font-medium">Recruitment category
            <select className="input mt-1" value={manual.job_category || ''} onChange={e => setManual({ ...manual, job_category: e.target.value })}>
              <option value="">Automatic from notification</option>
              {JOB_FILTER_CATEGORIES.map(category => <option key={category.id} value={category.id}>{category.option}</option>)}
            </select>
          </label>
        )}
        <input required placeholder="Title" className="input" onChange={e => setManual({ ...manual, title: e.target.value })} />
        <input placeholder="Source / official URL" className="input" onChange={e => setManual({ ...manual, source_url: e.target.value, official_url: e.target.value })} />
        <input placeholder="Organisation / Publisher" className="input" onChange={e => setManual({ ...manual, organization: e.target.value, publisher: e.target.value })} />
        <input placeholder="District slug (optional)" className="input" onChange={e => setManual({ ...manual, district_slug: e.target.value })} />
        <textarea placeholder="Summary (original, factual)" className="input" onChange={e => setManual({ ...manual, summary: e.target.value })} />
        <button className="btn !bg-teal-700 hover:!bg-teal-800 text-sm">Save</button>
      </form>

      {seo && (
        <div className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent p-5 mt-8">
          <b>SEO Audit — {seo.generated_at}</b>
          <p className="text-sm mt-2">Checked: {JSON.stringify(seo.checked)}</p>
          {seo.issues.length
            ? seo.issues.slice(0, 30).map((i: any, k: number) => <p key={k} className="text-sm mt-1">• {i.type} /{i.slug}: {i.issue}</p>)
            : <p className="text-sm text-[var(--accent)] mt-2">No issues found.</p>}
        </div>
      )}
    </div>
  );
}
