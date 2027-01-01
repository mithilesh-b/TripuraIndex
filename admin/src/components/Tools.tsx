import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle, ArrowUpRight, CalendarSync, Check, CircleAlert, Cloud, Image as ImageIcon,
  Languages, Play, RefreshCw, RotateCcw, SearchCheck, ShieldCheck, X,
} from 'lucide-react';
import { api, formatDate } from '../api';
import { Badge, ConfirmDialog, EmptyState, ErrorAlert, LoadingBlock, useToast } from './ui';

/* ================================================================ moderation */
type QueueItem = {
  id: string; slug: string; title: string; status?: string;
  publisher?: string; organization?: string; business_name?: string;
  published_at?: string; deadline?: string; created_at?: string;
  source_url?: string; link_url?: string; plan?: string; placement?: string;
  summary?: string; job_type?: string;
};
type ModerationData = { news: QueueItem[]; jobs: QueueItem[]; ads: QueueItem[] };

export function ModerationPage({ goto }: { goto: (tab: string) => void }) {
  const toast = useToast();
  const [data, setData] = useState<ModerationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'news' | 'jobs' | 'ads'>('news');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api<ModerationData>('/api/admin/moderation'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load moderation queue');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (kind: 'news' | 'jobs' | 'ads', item: QueueItem, action: 'approve' | 'reject') => {
    setBusy(`${kind}-${item.slug}-${action}`);
    try {
      await api('/api/admin/moderate', { method: 'POST', body: { kind, slug: item.slug, action } });
      toast.notify(action === 'approve' ? `Approved: ${item.title}` : `Rejected: ${item.title}`);
      await load();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : 'Moderation action failed', 'error');
    } finally {
      setBusy('');
    }
  };

  const items = data ? data[tab] : [];
  const counts = { news: data?.news.length || 0, jobs: data?.jobs.length || 0, ads: data?.ads.length || 0 };

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>Moderation queue</h2>
          <p>Pending stories, recruitment notices and advertisements awaiting an editorial decision. Approving publishes; rejecting keeps the record for audit.</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => load()} disabled={loading}><RefreshCw /> Refresh</button>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      <div className="pill-tabs" role="tablist">
        {(['news', 'jobs', 'ads'] as const).map((key) => (
          <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
            {key === 'news' ? 'News' : key === 'jobs' ? 'Jobs' : 'Advertisements'}
            <span className="n">{counts[key]}</span>
          </button>
        ))}
      </div>

      <div className="card">
        {loading ? <LoadingBlock label="Loading moderation queue…" /> : items.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="Queue is clear" text={`No pending ${tab === 'ads' ? 'advertisements' : tab} right now.`} />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: '40%' }}>Item</th>
                  <th>Details</th>
                  <th>Submitted</th>
                  <th style={{ textAlign: 'right', width: 290 }}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const link = tab === 'ads'
                    ? (item.link_url || item.source_url)
                    : (item.source_url || (item as any).notification_url || (item as any).apply_url);
                  const meta = tab === 'news'
                    ? [item.publisher, item.summary]
                    : tab === 'jobs'
                      ? [item.organization, item.deadline ? `Deadline ${formatDate(item.deadline)}` : null]
                      : [item.business_name, item.plan, item.placement].filter(Boolean);
                  return (
                    <tr key={item.id || item.slug}>
                      <td>
                        <div className="cell-main">
                          <span className="title-link" title={item.title}>{item.title}</span>
                          <div className="cell-sub">
                            {link && /^https?:\/\//i.test(link)
                              ? <a href={link} target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent)' }}>Open source</a>
                              : 'No source link'}
                            {' · '}<span className="mono">{item.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5 }}>{meta.filter(Boolean).slice(0, 2).map((value, i) => <div key={i}>{String(value)}</div>)}</div>
                      </td>
                      <td className="mono">{formatDate(item.created_at || item.published_at, true)}</td>
                      <td>
                        <div className="cell-actions">
                          <button className="btn btn-sm" onClick={() => goto(tab === 'ads' ? 'ads' : tab)} title="Open in section">
                            Open <ArrowUpRight />
                          </button>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => act(tab, item, 'reject')}
                            disabled={Boolean(busy)}
                          >
                            {busy === `${tab}-${item.slug}-reject` ? <span className="spinner" /> : <X />} Reject
                          </button>
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => act(tab, item, 'approve')}
                            disabled={Boolean(busy)}
                          >
                            {busy === `${tab}-${item.slug}-approve` ? <span className="spinner" /> : <Check />} {tab === 'ads' ? 'Approve' : 'Publish'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================== translations */
type Coverage = { total: number; translated: number; pending: number; pct: number };
const KIND_LABELS: Record<string, string> = {
  news: 'News stories', jobs: 'Recruitment notices', advertisements: 'Advertisements',
  education: 'Education updates', schemes: 'Government schemes',
};

export function TranslationsPage() {
  const toast = useToast();
  const [coverage, setCoverage] = useState<Record<string, Coverage> | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [lastResult, setLastResult] = useState<string>('');

  const load = useCallback(async () => {
    setError('');
    try {
      setCoverage(await api<Record<string, Coverage>>('/api/admin/translation-coverage'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load translation coverage');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      const result = await api<{ translated: number }>('/api/admin/translate-pending', { method: 'POST' });
      const message = result?.translated
        ? `Translated ${result.translated} record${result.translated === 1 ? '' : 's'} into Bangla.`
        : 'No records were translated. The provider may be unconfigured or the pending queue may be empty.';
      setLastResult(message);
      toast.notify(message, result?.translated ? 'success' : 'info');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation run failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>Translations</h2>
          <p>Generate Bangla headlines and summaries for pending records. The original official notice always remains authoritative alongside any translation.</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => load()}><RefreshCw /> Refresh</button>
          <button className="btn btn-primary" onClick={run} disabled={running}>
            {running ? <span className="spinner" /> : <Languages />} Translate pending
          </button>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}
      {lastResult && <div className="alert info" role="status"><CircleAlert /><div>{lastResult}</div></div>}

      <div className="card">
        <div className="card-head"><div><h3>Coverage by content type</h3><p>Share of records whose translation status is “done”</p></div></div>
        {loading ? <LoadingBlock /> : !coverage ? <EmptyState title="No coverage data" /> : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Content type</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ textAlign: 'right' }}>Translated</th>
                  <th style={{ textAlign: 'right' }}>Pending</th>
                  <th style={{ width: '34%' }}>Progress</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(coverage).map(([kind, row]) => (
                  <tr key={kind}>
                    <td><strong>{KIND_LABELS[kind] || kind}</strong></td>
                    <td style={{ textAlign: 'right' }} className="mono">{row.total.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{row.translated.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{row.pending.toLocaleString()}</td>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <div className="bar grow"><i style={{ width: `${row.total ? Math.max(0, Math.min(100, row.pct)) : 0}%` }} /></div>
                        <span className="mono" style={{ width: 46, textAlign: 'right' }}>{row.total ? `${row.pct}%` : '—'}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================ SEO tools */
export function SeoPage() {
  const toast = useToast();
  const [audit, setAudit] = useState<any | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [sitemap, setSitemap] = useState<any | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [backfillLimit, setBackfillLimit] = useState('10');
  const [confirmBackfill, setConfirmBackfill] = useState(false);

  const loadSitemap = useCallback(async () => {
    try {
      setSitemap(await api<any>('/api/sitemap-data'));
    } catch {
      setSitemap(null);
    }
  }, []);

  useEffect(() => { loadSitemap(); }, [loadSitemap]);

  const runAudit = async () => {
    setAuditLoading(true);
    setError('');
    try {
      const report = await api<any>('/api/admin/seo-audit');
      setAudit(report);
      toast.notify(`SEO audit complete: ${report.issues?.length || 0} issue${report.issues?.length === 1 ? '' : 's'} found.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SEO audit failed');
    } finally {
      setAuditLoading(false);
    }
  };

  const syncCalendar = async () => {
    setBusy('calendar');
    setError('');
    try {
      const data = await api<any>('/api/admin/sync-calendar', { method: 'POST' });
      setResult(`Calendar sync complete: ${data.created_events} event${data.created_events === 1 ? '' : 's'} created across ${data.jobs} jobs.`);
      toast.notify('Recruitment calendar synced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calendar sync failed');
    } finally {
      setBusy('');
    }
  };

  const runBackfill = async () => {
    setBusy('backfill');
    setError('');
    setConfirmBackfill(false);
    try {
      const limit = Math.max(1, Math.min(100, Number(backfillLimit) || 10));
      const data = await api<any>(`/api/admin/backfill-images?limit=${limit}`, { method: 'POST' });
      setResult(`Image backfill: ${data.stored} stored, ${data.failed} failed, ${data.skipped} skipped of ${data.processed} processed.`);
      toast.notify(`Image backfill processed ${data.processed} stories.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image backfill failed');
    } finally {
      setBusy('');
    }
  };

  const sitemapCounts = sitemap ? {
    news: sitemap.news?.length || 0,
    jobs: sitemap.jobs?.length || 0,
    ads: sitemap.ads?.length || 0,
    districts: sitemap.districts?.length || 0,
  } : null;

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>SEO &amp; maintenance</h2>
          <p>Audit published records, keep the recruitment calendar in sync and fetch missing publisher images into validated local storage.</p>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}
      {result && <div className="alert success" role="status"><Check /><div>{result}</div></div>}

      <div className="two-col">
        <div className="card">
          <div className="card-head">
            <div><h3>SEO audit</h3><p>Checks summaries, official application links and expired jobs still published</p></div>
            <button className="btn btn-sm btn-primary" onClick={runAudit} disabled={auditLoading}>
              {auditLoading ? <span className="spinner" /> : <SearchCheck />} Run audit
            </button>
          </div>
          <div className="card-body">
            {!audit ? (
              <div style={{ color: 'var(--muted)', fontSize: 13 }}>
                Run the audit to list records that need attention. Each run is recorded in the system log.
              </div>
            ) : (
              <>
                <div className="metric-row" style={{ marginBottom: 16 }}>
                  <div className="metric"><div className="n">{audit.checked?.news?.toLocaleString() ?? '—'}</div><div className="l">News checked</div></div>
                  <div className="metric"><div className="n">{audit.checked?.jobs?.toLocaleString() ?? '—'}</div><div className="l">Jobs checked</div></div>
                  <div className="metric"><div className="n" style={{ color: audit.issues?.length ? 'var(--accent)' : 'var(--green)' }}>{audit.issues?.length ?? 0}</div><div className="l">Issues found</div></div>
                </div>
                <div className="mono" style={{ marginBottom: 12 }}>Generated {formatDate(audit.generated_at, true)}</div>
                {(!audit.issues || audit.issues.length === 0) ? (
                  <div className="alert success" style={{ marginBottom: 0 }}><Check /><div>No SEO issues found in published content.</div></div>
                ) : (
                  <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto', border: '1px solid var(--rule)' }}>
                    <table className="data">
                      <thead><tr><th>Type</th><th>Slug</th><th>Issue</th></tr></thead>
                      <tbody>
                        {audit.issues.map((issue: any, index: number) => (
                          <tr key={`${issue.type}-${issue.slug}-${index}`}>
                            <td><Badge value={issue.type} /></td>
                            <td className="mono">{issue.slug}</td>
                            <td>{issue.issue}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-head"><div><h3>Recruitment calendar</h3><p>Rebuild closing and start events for every job</p></div></div>
            <div className="card-body">
              <p style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 12 }}>
                Materialises calendar events from application start dates and deadlines. Safe to run repeatedly; existing events are updated.
              </p>
              <button className="btn btn-dark" onClick={syncCalendar} disabled={Boolean(busy)}>
                {busy === 'calendar' ? <span className="spinner" /> : <CalendarSync />} Sync recruitment calendar
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div><h3>Publisher image backfill</h3><p>Fetch missing images for published stories</p></div></div>
            <div className="card-body">
              <p style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 12 }}>
                Visits each story’s source page, extracts the declared lead image, validates size and format, then stores the bytes locally. Failed fetches are recorded and skipped — no remote image is hotlinked.
              </p>
              <div className="row">
                <div className="field" style={{ width: 150 }}>
                  <label htmlFor="backfill-limit">Stories to process</label>
                  <input id="backfill-limit" type="number" min={1} max={100} value={backfillLimit} onChange={(e) => setBackfillLimit(e.target.value)} />
                </div>
                <button className="btn btn-dark" style={{ alignSelf: 'flex-end' }} onClick={() => setConfirmBackfill(true)} disabled={Boolean(busy)}>
                  {busy === 'backfill' ? <span className="spinner" /> : <ImageIcon />} Backfill images
                </button>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Sitemap data</h3><p>Public URL sets currently advertised to crawlers</p></div>
              <button className="btn btn-sm" onClick={() => { loadSitemap(); toast.notify('Sitemap counts refreshed.', 'info'); }}><RefreshCw /></button>
            </div>
            <div className="card-body">
              {!sitemapCounts ? <div style={{ color: 'var(--muted)', fontSize: 12.5 }}>Sitemap data unavailable.</div> : (
                <div className="metric-row">
                  <div className="metric"><div className="n">{sitemapCounts.news.toLocaleString()}</div><div className="l">News</div></div>
                  <div className="metric"><div className="n">{sitemapCounts.jobs.toLocaleString()}</div><div className="l">Jobs</div></div>
                  <div className="metric"><div className="n">{sitemapCounts.ads.toLocaleString()}</div><div className="l">Ads</div></div>
                  <div className="metric"><div className="n">{sitemapCounts.districts.toLocaleString()}</div><div className="l">Districts</div></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {confirmBackfill && (
        <ConfirmDialog
          tone="primary"
          title="Backfill publisher images?"
          message={`This will make up to ${Math.max(1, Math.min(100, Number(backfillLimit) || 10))} network requests to publisher pages. Continue?`}
          confirmLabel="Start backfill"
          onClose={() => setConfirmBackfill(false)}
          onConfirm={runBackfill}
        />
      )}
    </div>
  );
}

/* ================================================================ ingestion */
export function IngestionPage() {
  const toast = useToast();
  const [status, setStatus] = useState<any | null>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [statusData, sourceData] = await Promise.all([
        api<any>('/api/admin/ingestion/status'),
        api<any[]>('/api/admin/ingestion/sources').catch(() => []),
      ]);
      setStatus(statusData);
      setSources(Array.isArray(sourceData) ? sourceData : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load ingestion status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const enqueue = async () => {
    setBusy('enqueue');
    setError('');
    try {
      const data = await api<any>('/api/admin/ingestion/enqueue', { method: 'POST', body: { force: false } });
      const message = `Queued ${data.queued} source${data.queued === 1 ? '' : 's'}${data.mode ? ` (${data.mode})` : ''}.`;
      setNotice(message);
      toast.notify(message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not queue sources');
    } finally {
      setBusy('');
    }
  };

  const syncCloud = async () => {
    setBusy('cloud');
    setError('');
    try {
      const data = await api<any>('/api/admin/ingestion/cloud/sync', { method: 'POST' });
      const message = `Cloud schedule sync: ${JSON.stringify(data)}`;
      setNotice(message);
      toast.notify('Cloud schedules synced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cloud schedule sync failed');
    } finally {
      setBusy('');
    }
  };

  const retry = async (taskId: string) => {
    setBusy(`retry-${taskId}`);
    setError('');
    try {
      await api(`/api/admin/ingestion/tasks/${taskId}/retry`, { method: 'POST' });
      toast.notify('Task queued for retry.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not retry task');
    } finally {
      setBusy('');
    }
  };

  if (loading) {
    return (
      <div>
        <div className="page-intro"><div><h2>Ingestion pipeline</h2><p>Loading pipeline status…</p></div></div>
        <div className="card"><LoadingBlock /></div>
      </div>
    );
  }

  const taskCounts = status?.tasks || {};
  const recentTasks = status?.recent_tasks || [];
  const flag = (value: unknown) => value ? <Badge value="yes" tone="green" /> : <Badge value="no" tone="neutral" />;

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>Ingestion pipeline</h2>
          <p>Durable discovery queue, fetch tasks and source configurations. Collection only reads public official pages allowed by robots.txt and the SSRF guard.</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => load()}><RefreshCw /> Refresh</button>
          <button className="btn btn-primary" onClick={enqueue} disabled={Boolean(busy)}>
            {busy === 'enqueue' ? <span className="spinner" /> : <Play />} Queue due sources
          </button>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}
      {notice && <div className="alert info" role="status"><CircleAlert /><div>{notice}</div></div>}

      {!status ? <div className="card"><EmptyState title="Ingestion status unavailable" /></div> : (
        <>
          <div className="stat-grid">
            <div className="stat-card"><div className="stat-label">Engine</div><div className="stat-value" style={{ fontSize: 24 }}>{status.engine || '—'}</div><div className="stat-sub">{status.scheduler_running ? 'Scheduler running' : 'Scheduler stopped'} · {status.database}</div></div>
            <div className="stat-card"><div className="stat-label">Ingested items</div><div className="stat-value">{Number(status.items || 0).toLocaleString()}</div><div className="stat-sub">{Number(status.revisions || 0).toLocaleString()} revisions · {Number(status.resources || 0).toLocaleString()} resources</div></div>
            <div className="stat-card"><div className="stat-label">Source configs</div><div className="stat-value">{Number(status.sources || 0).toLocaleString()}</div><div className="stat-sub">{Number(status.review_observations || 0).toLocaleString()} observations flagged for review</div></div>
            <div className="stat-card"><div className="stat-label">Tasks</div><div className="stat-value">{Object.values(taskCounts).reduce((sum: number, count: any) => sum + Number(count || 0), 0).toLocaleString()}</div><div className="stat-sub">{Object.entries(taskCounts).map(([state, count]) => `${count} ${state}`).join(' · ') || 'No tasks yet'}</div></div>
          </div>

          <div className="two-col">
            <div className="card">
              <div className="card-head">
                <div><h3>Runtime capabilities</h3><p>Configured backends and integrations</p></div>
                <button className="btn btn-sm" onClick={syncCloud} disabled={Boolean(busy)}><Cloud /> Sync cloud</button>
              </div>
              <div className="card-body">
                <dl className="kv">
                  <dt>Local worker</dt><dd>{flag(status.local_worker_enabled)}</dd>
                  <dt>Scheduler</dt><dd>{flag(status.scheduler_running)}</dd>
                  <dt>Inngest</dt><dd>{flag(status.inngest_enabled)}</dd>
                  <dt>QStash</dt><dd>{flag(status.qstash_configured)}</dd>
                  <dt>Redis cache</dt><dd>{flag(status.redis_configured)}</dd>
                  <dt>TinyFish</dt><dd>{status.tinyfish_enabled ? <Badge value="enabled" tone="green" /> : <Badge value="disabled" tone="neutral" />} {status.tinyfish_configured ? '' : ' (no API key)'}</dd>
                  <dt>Playwright</dt><dd>{flag(status.browser_installed)}</dd>
                </dl>
                {Array.isArray(status.missing_keys) && status.missing_keys.length > 0 && (
                  <div className="alert warn" style={{ marginTop: 14, marginBottom: 0 }}>
                    <AlertTriangle />
                    <div>Missing configuration keys: <span className="mono">{status.missing_keys.join(', ')}</span>. Some cloud dispatch modes may be unavailable.</div>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-head"><div><h3>Recent tasks</h3><p>Newest queue jobs and worker attempts</p></div></div>
              {recentTasks.length === 0 ? <EmptyState title="No tasks yet" text="Use “Queue due sources” to schedule collection." /> : (
                <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
                  <table className="data">
                    <thead><tr><th>Kind</th><th>State</th><th>Attempts</th><th>Created</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
                    <tbody>
                      {recentTasks.map((task: any) => (
                        <tr key={task.id}>
                          <td>
                            <div className="cell-main">{task.kind || 'task'}</div>
                            {task.error && <div className="cell-sub" style={{ color: 'var(--danger)' }} title={task.error}>{task.error}</div>}
                          </td>
                          <td><Badge value={task.state || 'queued'} /></td>
                          <td className="mono">{task.attempts ?? 0}</td>
                          <td className="mono">{formatDate(task.created_at, true)}</td>
                          <td style={{ textAlign: 'right' }}>
                            {task.state !== 'done' && task.state !== 'completed' && task.state !== 'running' && (
                              <button className="btn btn-sm" onClick={() => retry(task.id)} disabled={Boolean(busy)}>
                                {busy === `retry-${task.id}` ? <span className="spinner" /> : <RotateCcw />} Retry
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <div className="card-head"><div><h3>Ingestion source configurations</h3><p>Adapters, scan schedules and per-source task counts</p></div></div>
            {sources.length === 0 ? <EmptyState title="No ingestion configs" text="Seed the ingestion pipeline from the backend to register source configurations." /> : (
              <div className="table-wrap">
                <table className="data">
                  <thead><tr><th>Source</th><th>Domain</th><th>State</th><th>Next scan</th><th style={{ textAlign: 'right' }}>Items</th><th style={{ textAlign: 'right' }}>Resources</th><th>Tasks</th></tr></thead>
                  <tbody>
                    {sources.map((source: any) => (
                      <tr key={source.id}>
                        <td><div className="cell-main"><span className="title-link">{source.name}</span><div className="cell-sub">{source.url}</div></div></td>
                        <td className="mono">{source.domain || '—'}</td>
                        <td><Badge value={source.enabled ? 'enabled' : 'disabled'} /></td>
                        <td className="mono">{formatDate(source.next_scan_at, true)}</td>
                        <td style={{ textAlign: 'right' }} className="mono">{Number(source.items || 0).toLocaleString()}</td>
                        <td style={{ textAlign: 'right' }} className="mono">{Number(source.resources || 0).toLocaleString()}</td>
                        <td className="mono">{Object.entries(source.task_states || {}).map(([state, count]) => `${count} ${state}`).join(' · ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
