'use client';

import { useCallback, useState } from 'react';
import { LoadingRegion, SkeletonRows } from './Skeleton';
import { apiFetcher, useApi } from '@/lib/swr';

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));
type Source = { id: string; name: string; domain: string; enabled: boolean; last_status?: string; interval_minutes: number; resources: number; items: number; task_states: Record<string, number>; last_error?: string; latest_resource?: { status: string } };
type Task = { id: string; state: string; error?: string; metrics?: Record<string, unknown> };
type Status = { engine: string; scheduler_running: boolean; local_worker_enabled: boolean; qstash_configured?: boolean; qstash_enabled?: boolean; cloud_pending?: string; redis_configured?: boolean; tinyfish_enabled?: boolean; database?: string; items: number; revisions: number; review_observations: number; tasks: Record<string, number>; missing_keys: string[]; recent_tasks: Task[] };

export default function IngestionPanel() {
  // SWR shares and caches these authenticated admin feeds and refreshes them
  // every 30 seconds while the tab is visible.
  const statusResource = useApi<Status>(API + '/api/admin/ingestion/status', {
    authenticated: true,
    refreshInterval: 30000,
    dedupingInterval: 5000,
  });
  const sourcesResource = useApi<Source[]>(API + '/api/admin/ingestion/sources', {
    authenticated: true,
    refreshInterval: 30000,
    dedupingInterval: 5000,
  });
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const status = statusResource.data ?? null;
  const sources = Array.isArray(sourcesResource.data) ? sourcesResource.data : [];
  const error = actionError || statusResource.error?.message || sourcesResource.error?.message || '';
  const initialLoading = (statusResource.isLoading || sourcesResource.isLoading) && !status && !error;

  const request = useCallback((path: string, method = 'GET', body?: unknown) =>
    apiFetcher<any>(API + '/api/admin/ingestion' + path, { method, body, authenticated: true }), []);

  const load = useCallback(async () => {
    await Promise.all([statusResource.mutate(), sourcesResource.mutate()]);
  }, [statusResource.mutate, sourcesResource.mutate]);

  async function action(path: string, body: unknown, method = 'POST') {
    setBusy(true);
    setMessage('');
    setActionError('');
    try {
      const result = await request(path, method, body);
      setMessage(result.schedules
        ? 'Cloud schedules synchronized.'
        : result.queued !== undefined
          ? `${result.queued} resources queued. ${result.mode === 'waiting_for_configuration' ? 'Start the local worker or configure cloud callbacks to process them.' : 'Progress appears below as workers finish.'}`
          : 'Collection settings updated.');
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Collection request failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-line bg-white dark:border-slate-700 dark:bg-transparent p-5 mt-6" aria-labelledby="ingestion-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ingestion-title" className="text-lg font-semibold">Automatic collection</h2>
          <p className="text-sm text-[var(--muted)] mt-1">News and recruitment sources refresh every two hours. Changes and source links are retained.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn text-sm" disabled={busy} onClick={() => { setActionError(''); void load(); }}>Refresh status</button>
          <button className="btn btn-teal text-sm disabled:opacity-50" disabled={busy || !status} onClick={() => void action('/enqueue', { force: true })}>{busy ? 'Queuing…' : 'Collect now'}</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      {initialLoading ? <LoadingRegion label="Loading collection status…"><SkeletonRows count={3} /></LoadingRegion> : status && <>
        <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 text-sm">
          <span><b>{status.items}</b> collected records</span>
          <span><b>{status.revisions}</b> saved versions</span>
          <span><b>{status.review_observations}</b> observations need review</span>
          <span>Worker: {status.engine === 'qstash' ? 'QStash' : status.engine === 'inngest' ? 'Inngest' : 'Local queue'}</span>
        </div>
        <p className="text-xs text-[var(--muted)] mt-2">{Object.entries(status.tasks || {}).map(([state, count]) => `${state}: ${count}`).join(' · ') || 'No tasks yet'}</p>
        {status.engine === 'local_queue' && <p className="text-xs text-[var(--muted)] mt-2">{status.scheduler_running ? 'Automatic collection is running while this backend is online.' : status.local_worker_enabled ? 'On-demand collection is enabled. Automatic scheduling is paused.' : 'No automatic worker is running. Start a scheduler or worker to process queued records.'}</p>}
        {status.cloud_pending && <p className="text-xs text-[var(--muted)] mt-2">QStash credentials are configured. A public HTTPS backend URL is needed to activate cloud scheduling.</p>}
        {status.qstash_enabled && <button disabled={busy} className="btn text-sm mt-3" onClick={() => void action('/cloud/sync', {})}>Sync cloud schedules</button>}
        <p className="text-xs text-[var(--muted)] mt-2">Database: {status.database === 'postgresql' ? 'PostgreSQL' : 'SQLite'} · Redis cache: {status.redis_configured ? 'configured' : 'off'} · TinyFish: {status.tinyfish_enabled ? 'available for selected sources' : 'off'}</p>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-sm text-left">
            <thead><tr className="border-b"><th className="py-2 pr-4">Source</th><th className="py-2 pr-4">Latest check</th><th className="py-2 pr-4">Refresh</th><th className="py-2">Collection</th></tr></thead>
            <tbody>
              {sources.map(source => (
                <tr key={source.id} className="border-b last:border-0">
                  <td className="py-3 pr-4"><b>{source.name}</b><small className="block text-[var(--muted)]">{source.domain} · {source.items} records · {source.resources} resources</small></td>
                  <td className="py-3 pr-4">{source.latest_resource?.status || source.last_status || 'Not checked'}{source.last_error && <details className="mt-1 text-xs"><summary className="cursor-pointer text-[var(--muted)]">Source issues</summary><p className="max-w-sm break-words mt-1">{source.last_error}</p></details>}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{source.interval_minutes} min</td>
                  <td className="py-3">
                    <div className="flex gap-2">
                      <button disabled={busy} className="underline text-[var(--accent)] disabled:opacity-50" onClick={() => void action('/sources/' + source.id, { enabled: !source.enabled }, 'PATCH')}>{source.enabled ? 'Pause' : 'Resume'}</button>
                      <button disabled={busy || !source.enabled} className="underline text-[var(--accent)] disabled:opacity-50" onClick={() => void action('/enqueue', { source_ids: [source.id], force: true })}>Check now</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium">Recent collection tasks</summary>
          <div className="space-y-2 mt-3">
            {(status.recent_tasks || []).map(task => (
              <div key={task.id} className="rounded border border-line p-3 text-xs">
                <div className="flex justify-between gap-3">
                  <b className="capitalize">{task.state}</b>
                  {['blocked', 'failed', 'retry'].includes(task.state) && <button disabled={busy} className="underline" onClick={() => void action('/tasks/' + task.id + '/retry', {})}>Retry</button>}
                </div>
                {task.error && <p className="mt-1 break-words">{task.error}</p>}
              </div>
            ))}
          </div>
        </details>
      </>}
    </section>
  );
}
