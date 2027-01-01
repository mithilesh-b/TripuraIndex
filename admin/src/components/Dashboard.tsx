import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight, BarChart3, Briefcase, CalendarDays, CircleAlert, Languages, Megaphone,
  Newspaper, RefreshCw, Rss, SearchCheck, ShieldCheck, Workflow,
} from 'lucide-react';
import { api, formatDate, type AdminMeta } from '../api';
import { Badge, ErrorAlert, LoadingBlock } from './ui';

type Coverage = { total: number; translated: number; pending: number; pct: number };
type Overview = {
  news: number; pending_news: number; jobs: number; pending_jobs: number;
  ads_pending: number; ads_active: number; calendar_events: number;
  translation_coverage: Record<string, Coverage>;
  sources: any[];
  logs: any[];
};
type IngestionStatus = {
  engine?: string; scheduler_running?: boolean; database?: string; local_worker_enabled?: boolean;
  sources?: number; items?: number; revisions?: number; review_observations?: number;
  tasks?: Record<string, number>;
  recent_tasks?: any[];
};

const COVERAGE_LABELS: Record<string, string> = {
  news: 'News stories', jobs: 'Recruitment notices', advertisements: 'Advertisements',
  education: 'Education updates', schemes: 'Government schemes',
};

export function Dashboard({ meta, goto }: { meta: AdminMeta | null; goto: (tab: string) => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [ingestion, setIngestion] = useState<IngestionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const data = await api<Overview>('/api/admin/overview');
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard');
    }
    try {
      const status = await api<IngestionStatus>('/api/admin/ingestion/status');
      setIngestion(status);
    } catch {
      setIngestion(null);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !overview) {
    return (
      <div>
        <div className="page-intro"><div><h2>Editorial overview</h2><p>Loading the desk…</p></div></div>
        <div className="card"><LoadingBlock label="Loading overview…" /></div>
      </div>
    );
  }

  const pendingTotal = (overview?.pending_news || 0) + (overview?.pending_jobs || 0) + (overview?.ads_pending || 0);
  const failedTasks = (ingestion?.tasks?.failed || 0) + (ingestion?.tasks?.dead || 0);
  const coverageEntries = Object.entries(overview?.translation_coverage || {});

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>Editorial overview</h2>
          <p>
            Everything published on Tripura Index — news, jobs, ads, schemes and sources — grounded in attributed sources.
            {meta ? ` ${meta.districts.length} districts · ${meta.news_categories.length} news categories in the taxonomy.` : ''}
          </p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => load(true)} disabled={refreshing}>
            <RefreshCw /> Refresh
          </button>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      <div className="stat-grid">
        <button className="stat-card accent" onClick={() => goto('news')}>
          <span className="stat-icon"><Newspaper /></span>
          <div className="stat-label">News stories</div>
          <div className="stat-value">{Number(overview?.news || 0).toLocaleString()}</div>
          <div className="stat-sub">{Number(overview?.pending_news || 0).toLocaleString()} awaiting review</div>
        </button>
        <button className="stat-card green" onClick={() => goto('jobs')}>
          <span className="stat-icon"><Briefcase /></span>
          <div className="stat-label">Recruitment notices</div>
          <div className="stat-value">{Number(overview?.jobs || 0).toLocaleString()}</div>
          <div className="stat-sub">{Number(overview?.pending_jobs || 0).toLocaleString()} pending · {Number(overview?.calendar_events || 0).toLocaleString()} calendar events</div>
        </button>
        <button className="stat-card amber" onClick={() => goto('ads')}>
          <span className="stat-icon"><Megaphone /></span>
          <div className="stat-label">Advertisements</div>
          <div className="stat-value">{Number(overview?.ads_active || 0).toLocaleString()}</div>
          <div className="stat-sub">{Number(overview?.ads_active || 0).toLocaleString()} approved live · {Number(overview?.ads_pending || 0).toLocaleString()} pending</div>
        </button>
        <button className="stat-card" onClick={() => goto('moderation')}>
          <span className="stat-icon"><ShieldCheck /></span>
          <div className="stat-label">Moderation queue</div>
          <div className="stat-value">{pendingTotal.toLocaleString()}</div>
          <div className="stat-sub">{Number(overview?.pending_news || 0)} news · {Number(overview?.pending_jobs || 0)} jobs · {Number(overview?.ads_pending || 0)} ads</div>
        </button>
        <button className="stat-card" onClick={() => goto('sources')}>
          <span className="stat-icon"><Rss /></span>
          <div className="stat-label">Registered sources</div>
          <div className="stat-value">{Number(overview?.sources?.length || 0).toLocaleString()}</div>
          <div className="stat-sub">{Number(overview?.sources?.filter((s: any) => s.enabled).length || 0)} enabled for collection</div>
        </button>
      </div>

      <div className="dash-grid">
        <div className="dash-stack">
          <div className="card">
            <div className="card-head">
              <div><h3>Translation coverage</h3><p>Bangla fields generated for published and pending records</p></div>
              <span className="badge neutral"><Languages style={{ width: 12, height: 12 }} /> EN → BN</span>
            </div>
            <div className="card-body">
              {coverageEntries.length === 0 ? <div style={{ color: 'var(--muted)' }}>No coverage data.</div> : (
                <div className="coverage-list">
                  {coverageEntries.map(([kind, data]) => (
                    <div className="coverage-row" key={kind}>
                      <div className="top">
                        <span>{COVERAGE_LABELS[kind] || kind}</span>
                        <span>{data.total ? `${data.translated.toLocaleString()} / ${data.total.toLocaleString()} · ${data.pct}%` : 'No records yet'}</span>
                      </div>
                      <div className="bar"><i style={{ width: `${data.total ? Math.max(0, Math.min(100, data.pct)) : 0}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
              <div className="row" style={{ marginTop: 16 }}>
                <button className="btn btn-sm" onClick={() => goto('translations')}>Open translation queue <ArrowUpRight /></button>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Recent activity</h3><p>Latest system log entries</p></div>
              <button className="btn btn-sm" onClick={() => goto('logs')}>All logs</button>
            </div>
            <div className="log-list">
              {(overview?.logs || []).length === 0 ? (
                <div className="empty"><strong>No activity recorded</strong><div style={{ fontSize: 12.5 }}>Collection and audit events will appear here.</div></div>
              ) : (overview?.logs || []).map((log: any) => (
                <div className="log-line" key={log.id}>
                  <span className="kind">{log.kind}</span>
                  <span className="msg">{log.message}</span>
                  <span className="when">{formatDate(log.created_at, true)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="dash-stack">
          <div className="card">
            <div className="card-head"><div><h3>Quick actions</h3><p>Jump to frequent editorial tasks</p></div></div>
            <div className="card-body">
              <div className="quick-grid">
                <button className="quick-btn" onClick={() => goto('analytics')}><BarChart3 /> Audience analytics</button>
                <button className="quick-btn" onClick={() => goto('news')}><Newspaper /> Manage news</button>
                <button className="quick-btn" onClick={() => goto('jobs')}><Briefcase /> Manage jobs</button>
                <button className="quick-btn" onClick={() => goto('ads')}><Megaphone /> Manage ads</button>
                <button className="quick-btn" onClick={() => goto('moderation')}><ShieldCheck /> Review queue</button>
                <button className="quick-btn" onClick={() => goto('sources')}><Rss /> Sources &amp; collection</button>
                <button className="quick-btn" onClick={() => goto('seo')}><SearchCheck /> SEO &amp; maintenance</button>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Pipeline status</h3><p>Ingestion worker and queue health</p></div>
              <button className="btn btn-sm" onClick={() => goto('ingestion')}>Details</button>
            </div>
            <div className="card-body">
              {!ingestion ? (
                <div className="alert warn"><CircleAlert /><div>Ingestion status is unavailable. Check that the backend is running.</div></div>
              ) : (
                <>
                  <dl className="kv">
                    <dt>Engine</dt><dd><Badge value={ingestion.engine || 'local_queue'} /></dd>
                    <dt>Database</dt><dd><Badge value={ingestion.database || 'unknown'} tone="neutral" /></dd>
                    <dt>Scheduler</dt><dd><Badge value={ingestion.scheduler_running ? 'running' : 'stopped'} /></dd>
                    <dt>Ingested items</dt><dd>{Number(ingestion.items || 0).toLocaleString()} items · {Number(ingestion.revisions || 0).toLocaleString()} revisions</dd>
                    <dt>Queue</dt><dd>{Object.entries(ingestion.tasks || {}).map(([state, count]) => `${count} ${state}`).join(' · ') || 'No tasks'}</dd>
                    <dt>Review flags</dt><dd>{Number(ingestion.review_observations || 0).toLocaleString()} observations need review</dd>
                  </dl>
                  {failedTasks > 0 && (
                    <div className="alert warn" style={{ marginTop: 12, marginBottom: 0 }}>
                      <CircleAlert /><div>{failedTasks} ingestion task{failedTasks === 1 ? '' : 's'} need attention.</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div><h3>Grounding reminders</h3></div></div>
            <div className="card-body" style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.65 }}>
              <p><strong style={{ color: 'var(--ink)' }}>Never invent.</strong> Only publish facts, dates, vacancies and sources verified from official pages.</p>
              <p style={{ marginTop: 8 }}><strong style={{ color: 'var(--ink)' }}>Attribute every image.</strong> Publisher images are stored locally only after validation; credit is mandatory.</p>
              <p style={{ marginTop: 8 }}><strong style={{ color: 'var(--ink)' }}>Official link wins.</strong> Keep the original notification URL alongside every summary or translation.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
