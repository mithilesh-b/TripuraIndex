import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, BarChart3, Clock, Eye, Globe2, MapPin, Monitor, MousePointerClick,
  Radio, RefreshCw, Search, Smartphone, Tablet, TrendingUp, Users,
} from 'lucide-react';
import { api, formatDate } from '../api';
import { Badge, EmptyState, ErrorAlert, LoadingBlock } from './ui';

type Breakdown = { label: string; pageviews: number; visitors: number };
type Referrer = { host: string; category: string; pageviews: number; visitors: number };
type GeoRow = { country?: string | null; region?: string | null; city?: string | null; pageviews: number; visitors: number };
type Campaign = { source?: string | null; medium?: string | null; campaign?: string | null; pageviews: number; visitors: number };
type DailyPoint = { day: string; pageviews: number; visitors: number; sessions: number };
type RecentVisit = {
  occurred_at: string; path: string; title?: string | null;
  referrer_host?: string | null; referrer_category: string;
  country?: string | null; region?: string | null; city?: string | null;
  device: string; browser?: string | null; os?: string | null;
};
type AnalyticsOverview = {
  range: { days: number; start_day: string; end_day: string; timezone_offset_minutes: number; retention_days: number; generated_at: string };
  totals: {
    pageviews: number; visitors: number; sessions: number; pages_per_session: number;
    bounce_sessions: number; bounce_rate: number; today_pageviews: number; today_visitors: number;
    live_visitors: number; live_pageviews: number;
  };
  daily: DailyPoint[];
  top_pages: { path: string; title?: string | null; pageviews: number; visitors: number }[];
  referrers: Referrer[];
  referrer_categories: Breakdown[];
  countries: Breakdown[];
  regions: GeoRow[];
  cities: GeoRow[];
  devices: Breakdown[];
  browsers: Breakdown[];
  operating_systems: Breakdown[];
  languages: Breakdown[];
  campaigns: Campaign[];
  recent: RecentVisit[];
};

const RANGES = [7, 30, 90] as const;

let regionNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionNames = null;
}

function countryName(code?: string | null) {
  if (!code) return 'Unknown';
  try {
    return regionNames?.of(code) || code;
  } catch {
    return code;
  }
}

function n(value: number) {
  return Number(value || 0).toLocaleString();
}

function pct(part: number, total: number) {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

function shortDay(day: string) {
  return day.length >= 10 ? day.slice(5) : day;
}

function deviceIcon(label: string) {
  if (label === 'mobile') return <Smartphone />;
  if (label === 'tablet') return <Tablet />;
  return <Monitor />;
}

const CATEGORY_LABELS: Record<string, string> = {
  direct: 'Direct / none', search: 'Search engines', social: 'Social networks', referral: 'Other referrals',
};
const CATEGORY_TONES: Record<string, string> = {
  direct: 'neutral', search: 'blue', social: 'purple', referral: 'amber',
};

function TrendChart({ data }: { data: DailyPoint[] }) {
  const width = 760;
  const height = 220;
  const pad = { left: 38, right: 14, top: 16, bottom: 28 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(1, ...data.map((point) => point.pageviews), ...data.map((point) => point.visitors));
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const barW = Math.max(2, Math.min(16, innerW / Math.max(1, data.length) - 3));
  const xFor = (index: number) => (data.length > 1 ? pad.left + index * step : pad.left + innerW / 2);
  const yFor = (value: number) => pad.top + innerH - (value / max) * innerH;
  const linePoints = data.map((point, index) => `${xFor(index).toFixed(1)},${yFor(point.visitors).toFixed(1)}`).join(' ');
  const gridValues = [0, 0.5, 1].map((ratio) => Math.round(max * ratio));
  const labelIndexes = data.length > 1 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : [0];

  return (
    <div className="trend-wrap">
      <div className="trend-legend">
        <span><i className="legend-bar" /> Pageviews</span>
        <span><i className="legend-line" /> Unique visitors</span>
      </div>
      <svg className="trend-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily pageviews and unique visitors">
        {gridValues.map((value, index) => (
          <g key={index}>
            <line x1={pad.left} x2={width - pad.right} y1={yFor(value)} y2={yFor(value)} className="trend-grid" />
            <text x={pad.left - 7} y={yFor(value) + 3.5} textAnchor="end" className="trend-axis">{n(value)}</text>
          </g>
        ))}
        {data.map((point, index) => {
          const x = xFor(index);
          const y = yFor(point.pageviews);
          return (
            <g key={point.day}>
              <rect
                x={x - barW / 2}
                y={y}
                width={barW}
                height={Math.max(0, pad.top + innerH - y)}
                rx={Math.min(3, barW / 2)}
                className="trend-bar"
              >
                <title>{`${point.day}: ${n(point.pageviews)} pageviews, ${n(point.visitors)} visitors`}</title>
              </rect>
              {point.pageviews > 0 && data.length <= 14 && (
                <text x={x} y={Math.max(pad.top - 3, y - 4)} textAnchor="middle" className="trend-value">{n(point.pageviews)}</text>
              )}
            </g>
          );
        })}
        {data.length > 1 && <polyline points={linePoints} className="trend-line" fill="none" />}
        {data.map((point, index) => (
          <circle key={point.day} cx={xFor(index)} cy={yFor(point.visitors)} r={data.length <= 45 ? 2.4 : 0} className="trend-dot">
            <title>{`${point.day}: ${n(point.visitors)} unique visitors`}</title>
          </circle>
        ))}
        {labelIndexes.map((index) => (
          <text key={index} x={xFor(index)} y={height - 8} textAnchor={index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'} className="trend-axis">
            {shortDay(data[index]?.day || '')}
          </text>
        ))}
      </svg>
    </div>
  );
}

function BreakdownList({ items, empty, nameFor }: { items: Breakdown[]; empty: string; nameFor?: (label: string) => string }) {
  const top = useMemo(() => Math.max(1, ...items.map((item) => item.pageviews)), [items]);
  if (!items.length) return <div className="an-empty-note">{empty}</div>;
  return (
    <div className="an-list">
      {items.map((item) => (
        <div className="an-row" key={item.label}>
          <div className="an-row-top">
            <span className="an-row-name" title={item.label}>{nameFor ? nameFor(item.label) : item.label}</span>
            <span className="an-row-stats"><strong>{n(item.pageviews)}</strong> views <em>{n(item.visitors)} visitors</em></span>
          </div>
          <div className="bar"><i style={{ width: `${Math.max(3, (item.pageviews / top) * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export function AnalyticsPage() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      setData(await api<AnalyticsOverview>(`/api/admin/analytics/overview?days=${days}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load analytics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [days]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) {
    return (
      <div>
        <div className="page-intro"><div><h2>Audience analytics</h2><p>Loading visitor insights…</p></div></div>
        <div className="card"><LoadingBlock label="Loading analytics…" /></div>
      </div>
    );
  }

  const totals = data?.totals;
  const hasData = Boolean(totals && totals.pageviews > 0);
  const maxCountry = Math.max(1, ...(data?.countries || []).map((item) => item.pageviews));
  const maxDevice = Math.max(1, ...(data?.devices || []).map((item) => item.pageviews));

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>Audience analytics</h2>
          <p>
            First-party pageviews, unique visitors, geography, referrers and devices recorded from the public site.
            No raw IP addresses, user agents or advertising cookies are stored.
          </p>
        </div>
        <div className="page-actions">
          <span className="live-pill" title="Visitors active in the last 30 minutes">
            <i className={totals?.live_visitors ? 'live-dot on' : 'live-dot'} /> {n(totals?.live_visitors || 0)} active now
          </span>
          <button className="btn" onClick={() => load(true)} disabled={refreshing}>
            <RefreshCw /> Refresh
          </button>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      <div className="an-toolbar">
        <div className="pill-tabs" role="tablist" aria-label="Analytics date range">
          {RANGES.map((range) => (
            <button
              key={range}
              role="tab"
              aria-selected={days === range}
              className={days === range ? 'active' : ''}
              onClick={() => setDays(range)}
            >
              Last {range} days
            </button>
          ))}
        </div>
        {data && (
          <span className="an-range-note">
            {data.range.start_day} → {data.range.end_day} · {data.range.timezone_offset_minutes === 330 ? 'IST' : `UTC${data.range.timezone_offset_minutes >= 0 ? '+' : ''}${data.range.timezone_offset_minutes / 60}h`} · retained {data.range.retention_days} days
          </span>
        )}
      </div>

      <div className="stat-grid">
        <div className="stat-card accent">
          <span className="stat-icon"><Eye /></span>
          <div className="stat-label">Pageviews</div>
          <div className="stat-value">{n(totals?.pageviews || 0)}</div>
          <div className="stat-sub">{n(totals?.today_pageviews || 0)} today</div>
        </div>
        <div className="stat-card green">
          <span className="stat-icon"><Users /></span>
          <div className="stat-label">Unique visitors</div>
          <div className="stat-value">{n(totals?.visitors || 0)}</div>
          <div className="stat-sub">{n(totals?.today_visitors || 0)} today</div>
        </div>
        <div className="stat-card amber">
          <span className="stat-icon"><Activity /></span>
          <div className="stat-label">Sessions</div>
          <div className="stat-value">{n(totals?.sessions || 0)}</div>
          <div className="stat-sub">{Number(totals?.pages_per_session || 0).toFixed(2)} pages per session</div>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><MousePointerClick /></span>
          <div className="stat-label">Bounce rate</div>
          <div className="stat-value">{Number(totals?.bounce_rate || 0).toFixed(1)}%</div>
          <div className="stat-sub">{n(totals?.bounce_sessions || 0)} single-page sessions</div>
        </div>
      </div>

      {!hasData ? (
        <div className="card">
          <EmptyState
            icon={<BarChart3 />}
            title="No visits recorded in this range"
            text="Tracking is active on the public site. Pageviews will appear here as soon as visitors browse public pages."
          />
        </div>
      ) : (
        <>
          <div className="an-grid">
            <div className="card an-span-2">
              <div className="card-head">
                <div><h3>Traffic trend</h3><p>Daily pageviews and unique visitors over the selected range</p></div>
                <Badge value={`${days} days`} tone="neutral" />
              </div>
              <div className="card-body">
                <TrendChart data={data?.daily || []} />
              </div>
            </div>
          </div>

          <div className="an-grid">
            <div className="card">
              <div className="card-head">
                <div><h3>Top pages</h3><p>Most viewed public paths in this range</p></div>
                <span className="badge neutral"><TrendingUp style={{ width: 12, height: 12 }} /> {n(data?.top_pages.length || 0)}</span>
              </div>
              <div className="table-wrap">
                {(data?.top_pages || []).length === 0 ? <div className="an-empty-note" style={{ padding: 16 }}>No page data yet.</div> : (
                  <table className="data">
                    <thead><tr><th>Page</th><th style={{ textAlign: 'right' }}>Views</th><th style={{ textAlign: 'right' }}>Visitors</th></tr></thead>
                    <tbody>
                      {(data?.top_pages || []).map((page) => (
                        <tr key={page.path}>
                          <td>
                            <div className="cell-main"><span className="title-link" title={page.title || page.path}>{page.path}</span></div>
                            <div className="cell-sub">{page.title || 'Untitled page'}</div>
                          </td>
                          <td className="mono" style={{ textAlign: 'right', color: 'var(--ink)' }}>{n(page.pageviews)}</td>
                          <td className="mono" style={{ textAlign: 'right' }}>{n(page.visitors)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div><h3>Referrers</h3><p>Where visitors arrived from</p></div>
                <span className="badge neutral"><Search style={{ width: 12, height: 12 }} /> Sources</span>
              </div>
              <div className="card-body">
                <div className="an-chip-row">
                  {(data?.referrer_categories || []).map((item) => (
                    <span className={`badge ${CATEGORY_TONES[item.label] || 'neutral'}`} key={item.label}>
                      {CATEGORY_LABELS[item.label] || item.label}: {n(item.pageviews)}
                    </span>
                  ))}
                </div>
                {(data?.referrers || []).length === 0 ? (
                  <div className="an-empty-note">No external referrers recorded yet. Direct visits are counted in the totals above.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data an-compact">
                      <thead><tr><th>Referrer</th><th>Type</th><th style={{ textAlign: 'right' }}>Views</th></tr></thead>
                      <tbody>
                        {(data?.referrers || []).map((item) => (
                          <tr key={item.host}>
                            <td>
                              <div className="cell-main"><span className="title-link" title={item.host}>{item.host}</span></div>
                              <div className="cell-sub">{n(item.visitors)} visitors</div>
                            </td>
                            <td><Badge value={CATEGORY_LABELS[item.category] || item.category} tone={CATEGORY_TONES[item.category] || 'neutral'} /></td>
                            <td className="mono" style={{ textAlign: 'right', color: 'var(--ink)' }}>{n(item.pageviews)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="an-grid">
            <div className="card">
              <div className="card-head">
                <div><h3>Geo locations</h3><p>Countries, regions and cities supplied by CDN geo headers or optional GeoIP database</p></div>
                <span className="badge neutral"><Globe2 style={{ width: 12, height: 12 }} /> Geography</span>
              </div>
              <div className="card-body">
                <div className="an-two-col">
                  <div>
                    <h4 className="an-subhead">Countries</h4>
                    {(data?.countries || []).length === 0 ? <div className="an-empty-note">No country data captured yet. Configure CDN geo headers or GEOIP_DB_PATH for location breakdowns.</div> : (
                      <div className="an-list">
                        {(data?.countries || []).map((item) => (
                          <div className="an-row" key={item.label}>
                            <div className="an-row-top">
                              <span className="an-row-name">{countryName(item.label)} <small className="mono">{item.label}</small></span>
                              <span className="an-row-stats"><strong>{n(item.pageviews)}</strong> views</span>
                            </div>
                            <div className="bar"><i style={{ width: `${Math.max(3, (item.pageviews / maxCountry) * 100)}%` }} /></div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <h4 className="an-subhead">Cities</h4>
                    {(data?.cities || []).length === 0 ? (
                      <div className="an-empty-note">No city-level data captured yet.</div>
                    ) : (
                      <div className="an-list">
                        {(data?.cities || []).map((item, index) => (
                          <div className="an-row" key={`${item.city}-${index}`}>
                            <div className="an-row-top">
                              <span className="an-row-name"><MapPin style={{ width: 13, height: 13, verticalAlign: '-2px' }} /> {item.city}</span>
                              <span className="an-row-stats"><strong>{n(item.pageviews)}</strong> views</span>
                            </div>
                            <div className="an-row-sub">{[item.region, countryName(item.country)].filter(Boolean).join(', ')}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {(data?.regions || []).length > 0 && (
                      <div className="an-chip-row" style={{ marginTop: 12 }}>
                        {(data?.regions || []).slice(0, 8).map((item, index) => (
                          <span className="badge neutral" key={`${item.region}-${index}`}>{item.region}{item.country ? `, ${item.country}` : ''}: {n(item.pageviews)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div><h3>Devices & technology</h3><p>Device type, browser, operating system and language</p></div>
                <span className="badge neutral"><Monitor style={{ width: 12, height: 12 }} /> Devices</span>
              </div>
              <div className="card-body">
                <div className="an-device-row">
                  {(data?.devices || []).map((item) => (
                    <div className="an-device" key={item.label}>
                      <span className="an-device-icon">{deviceIcon(item.label)}</span>
                      <div>
                        <strong>{n(item.pageviews)}</strong>
                        <small>{item.label} · {pct(item.pageviews, totals?.pageviews || 0)}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bar an-stack-bar" aria-hidden="true">
                  {(data?.devices || []).map((item, index) => (
                    <i key={item.label} style={{ width: `${(item.pageviews / Math.max(1, data?.devices.reduce((sum, d) => sum + d.pageviews, 0) || 1)) * 100}%`, opacity: 1 - index * 0.18 }} />
                  ))}
                </div>
                <h4 className="an-subhead">Browsers</h4>
                <BreakdownList items={data?.browsers || []} empty="No browser data yet." />
                <h4 className="an-subhead">Operating systems</h4>
                <BreakdownList items={data?.operating_systems || []} empty="No operating system data yet." />
                <h4 className="an-subhead">Languages</h4>
                <div className="an-chip-row">
                  {(data?.languages || []).length === 0 ? <span className="an-empty-note">No language data yet.</span> : (data?.languages || []).map((item) => (
                    <span className="badge neutral" key={item.label}>{item.label}: {n(item.pageviews)}</span>
                  ))}
                </div>
                <div className="an-device-scale"><span><Eye style={{ width: 12, height: 12, verticalAlign: '-2px' }} /> {n(data?.devices.reduce((sum, d) => sum + d.pageviews, 0) || 0)} device-tracked views</span><span>max {n(maxDevice)}</span></div>
              </div>
            </div>
          </div>

          {(data?.campaigns || []).length > 0 && (
            <div className="card">
              <div className="card-head">
                <div><h3>Campaigns</h3><p>Traffic tagged with UTM parameters</p></div>
                <span className="badge neutral"><Radio style={{ width: 12, height: 12 }} /> UTM</span>
              </div>
              <div className="table-wrap">
                <table className="data">
                  <thead><tr><th>Source</th><th>Medium</th><th>Campaign</th><th style={{ textAlign: 'right' }}>Views</th><th style={{ textAlign: 'right' }}>Visitors</th></tr></thead>
                  <tbody>
                    {(data?.campaigns || []).map((item, index) => (
                      <tr key={`${item.source}-${item.medium}-${item.campaign}-${index}`}>
                        <td>{item.source || '—'}</td>
                        <td>{item.medium || '—'}</td>
                        <td>{item.campaign || '—'}</td>
                        <td className="mono" style={{ textAlign: 'right', color: 'var(--ink)' }}>{n(item.pageviews)}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{n(item.visitors)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <div><h3>Recent visits</h3><p>Latest tracked pageviews (visitor identifiers are never exposed)</p></div>
              <span className="badge neutral"><Clock style={{ width: 12, height: 12 }} /> Latest {n(data?.recent.length || 0)}</span>
            </div>
            <div className="table-wrap">
              {(data?.recent || []).length === 0 ? <div className="an-empty-note" style={{ padding: 16 }}>No recent visits.</div> : (
                <table className="data">
                  <thead><tr><th>When</th><th>Page</th><th>Source</th><th>Location</th><th>Device</th></tr></thead>
                  <tbody>
                    {(data?.recent || []).map((visit, index) => (
                      <tr key={`${visit.occurred_at}-${visit.path}-${index}`}>
                        <td className="mono" style={{ whiteSpace: 'nowrap' }}>{formatDate(visit.occurred_at, true)}</td>
                        <td>
                          <div className="cell-main"><span className="title-link" title={visit.title || visit.path}>{visit.path}</span></div>
                          <div className="cell-sub">{visit.title || 'Untitled page'}</div>
                        </td>
                        <td>
                          {visit.referrer_host ? (
                            <><Badge value={CATEGORY_LABELS[visit.referrer_category] || visit.referrer_category} tone={CATEGORY_TONES[visit.referrer_category] || 'neutral'} /><div className="cell-sub">{visit.referrer_host}</div></>
                          ) : <Badge value="Direct / none" tone="neutral" />}
                        </td>
                        <td>
                          {[visit.city, visit.region, visit.country ? countryName(visit.country) : null].filter(Boolean).join(', ') || <span className="mono">Unknown</span>}
                        </td>
                        <td>
                          <div className="cell-main" style={{ fontWeight: 500 }}>{visit.device}{visit.browser ? ` · ${visit.browser}` : ''}</div>
                          <div className="cell-sub">{visit.os || 'Unknown OS'}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}

      <div className="alert info an-privacy-note">
        <Globe2 />
        <div>
          <strong>Privacy note.</strong> Analytics uses a random first-party visitor identifier stored in the browser (not an auth token),
          hashed server-side. Raw IP addresses and user-agent strings are never stored; geo comes from CDN headers or an optional
          self-hosted GeoIP database. Bots and visitors sending DNT/GPC signals are skipped. Retention: {data?.range.retention_days || 180} days.
        </div>
      </div>
    </div>
  );
}
