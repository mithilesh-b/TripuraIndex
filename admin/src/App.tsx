import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight, BarChart3, Briefcase, Building2, CalendarDays, CircleAlert, ExternalLink, GraduationCap,
  Landmark, Languages, LayoutDashboard, LogOut, Map, Megaphone, Menu, Newspaper, Rss,
  ScrollText, SearchCheck, ShieldCheck, Tags, Users, Workflow, X,
} from 'lucide-react';
import { API_BASE, api, type AdminMeta, type User } from './api';
import { useToast } from './components/ui';
import { Dashboard } from './components/Dashboard';
import { AnalyticsPage } from './components/AnalyticsPage';
import { NewsPage } from './components/NewsPage';
import { SourcesPage } from './components/SourcesPage';
import { IngestionPage, ModerationPage, SeoPage, TranslationsPage } from './components/Tools';
import { ResourcePage } from './components/ResourcePage';
import {
  adsConfig, advertisersConfig, categoriesConfig, districtsConfig, educationConfig,
  eventsConfig, jobsConfig, logsConfig, schemesConfig, tourismConfig, usersConfig,
} from './config';

const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const SITE_URL = (import.meta.env.VITE_SITE_URL || (import.meta.env.DEV ? 'http://localhost:3000' : '/')).replace(/\/$/, '') || '/';

type NavItem = {
  key: string;
  label: string;
  icon: typeof LayoutDashboard;
  hint: string;
};
type NavGroup = { label: string; items: NavItem[] };

const NAV: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, hint: 'Editorial desk at a glance' },
      { key: 'analytics', label: 'Analytics', icon: BarChart3, hint: 'Visitors, geography, referrers and devices' },
    ],
  },
  {
    label: 'Content',
    items: [
      { key: 'news', label: 'News', icon: Newspaper, hint: 'Stories, images and attribution' },
      { key: 'jobs', label: 'Jobs', icon: Briefcase, hint: 'Recruitment notices and deadlines' },
      { key: 'education', label: 'Education', icon: GraduationCap, hint: 'Admissions and campus updates' },
      { key: 'schemes', label: 'Schemes', icon: Landmark, hint: 'Government welfare schemes' },
      { key: 'events', label: 'Events', icon: CalendarDays, hint: 'Festivals and public events' },
      { key: 'tourism', label: 'Tourism', icon: Map, hint: 'Verified destinations' },
    ],
  },
  {
    label: 'Advertising',
    items: [
      { key: 'ads', label: 'Advertisements', icon: Megaphone, hint: 'Campaigns, placements and approvals' },
      { key: 'advertisers', label: 'Advertisers', icon: Building2, hint: 'Local businesses and sponsors' },
    ],
  },
  {
    label: 'Sources & pipeline',
    items: [
      { key: 'sources', label: 'Sources', icon: Rss, hint: 'Collection sources and trust scores' },
      { key: 'ingestion', label: 'Ingestion', icon: Workflow, hint: 'Queue, tasks and worker status' },
      { key: 'moderation', label: 'Moderation', icon: ShieldCheck, hint: 'Pending reviews across content' },
    ],
  },
  {
    label: 'Quality',
    items: [
      { key: 'translations', label: 'Translations', icon: Languages, hint: 'Bangla coverage and translation runs' },
      { key: 'seo', label: 'SEO & tools', icon: SearchCheck, hint: 'Audits, calendar sync, image backfill' },
    ],
  },
  {
    label: 'Taxonomy',
    items: [
      { key: 'districts', label: 'Districts', icon: Map, hint: 'Tripura districts and counts' },
      { key: 'categories', label: 'Categories', icon: Tags, hint: 'News and advertisement taxonomy' },
    ],
  },
  {
    label: 'System',
    items: [
      { key: 'users', label: 'Users & roles', icon: Users, hint: 'Accounts and admin access' },
      { key: 'logs', label: 'Logs', icon: ScrollText, hint: 'Audit and maintenance events' },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((group) => group.items);
const itemFor = (key: string) => ALL_ITEMS.find((item) => item.key === key) || ALL_ITEMS[0];

function tabFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return ALL_ITEMS.some((item) => item.key === raw) ? raw : 'dashboard';
}

function LoginScreen({ error, onSignedIn, onRetry }: { error?: string; onSignedIn: (user: User) => void; onRetry?: () => void }) {
  const [providers, setProviders] = useState<any | null>(null);
  const [providerError, setProviderError] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  useEffect(() => {
    api<any>('/api/auth/providers')
      .then(setProviders)
      .catch(() => setProviderError(true));
  }, []);
  const googleReady = providers?.google;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setFormError('Enter your admin email and password.');
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      const session = await api<{ user: User }>('/api/auth/admin/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      setPassword('');
      onSignedIn(session.user);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-page">
      <div className="login-hero">
        <div className="brand">
          <span className="brand-mark">TI</span>
          <div className="brand-text"><strong>Tripura Index</strong><span>Editorial Desk</span></div>
        </div>
        <div>
          <h1>Ground the story.<br /><em>Serve Tripura.</em></h1>
          <p>
            News, recruitment notices, local offers and public information — every record tied to its official source.
            Manage it all from one desk.
          </p>
        </div>
        <div className="hero-foot">ADMINISTRATION · TRIPURA INDEX · {new Date().getFullYear()}</div>
      </div>
      <div className="login-panel">
        <div className="login-card">
          <div className="eyebrow">Restricted access</div>
          <h2>Sign in to the desk</h2>
          <p>Use the email and password of an account with the <strong>admin</strong> role on Tripura Index.</p>
          {(formError || error) && (
            <div className="alert" role="alert" style={{ marginTop: 18 }}>
              <CircleAlert /><div>{formError || error}</div>
            </div>
          )}
          {providerError && (
            <div className="alert warn" role="alert" style={{ marginTop: 18 }}>
              <CircleAlert /><div>The backend API is not reachable at <span className="mono">{API_BASE}</span>. Start the backend, then reload.</div>
            </div>
          )}
          <form className="login-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          {googleReady && (
            <>
              <div className="divider-or login-alt">or</div>
              <a className="btn google-btn" href={`${API_BASE}/api/auth/google/login?next=${encodeURIComponent('/admin')}`}>
                Continue with Google <ArrowUpRight />
              </a>
            </>
          )}
          {providerError && onRetry && (
            <button type="button" className="btn" style={{ width: '100%', marginTop: 8 }} onClick={onRetry}>Recheck backend</button>
          )}
          <div className="login-note">
            <strong>Secure sessions.</strong> Your session is held in an HttpOnly cookie and every admin request is
            checked for the admin role on the server.
          </div>
          <div className="login-links">
            <a href={SITE_URL} target="_blank" rel="noreferrer noopener">Open public site</a>
            <a href={`${API_BASE}/api/health`} target="_blank" rel="noreferrer noopener">API health</a>
          </div>
        </div>
      </div>
    </div>
  );
}

function CompleteScreen({ onComplete, error, onRetry }: { onComplete: () => void; error: string; onRetry: () => void }) {
  useEffect(() => {
    if (!error) onComplete();
  }, [error, onComplete]);
  return (
    <div className="complete-screen">
      <div className="complete-card">
        <span className="brand-mark" style={{ margin: '0 auto' }}>TI</span>
        {error ? (
          <>
            <h1>Sign-in could not be completed</h1>
            <p>{error}</p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
              <button className="btn btn-primary" onClick={onRetry}>Try again</button>
              <a className="btn" href={`${BASE_PATH}/`}>Back to sign in</a>
            </div>
          </>
        ) : (
          <>
            <h1>Completing sign-in…</h1>
            <p>Confirming your secure admin session.</p>
            <div style={{ marginTop: 16 }}><span className="spinner" /></div>
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const toast = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [completing, setCompleting] = useState(() => window.location.pathname.replace(/\/+$/, '') === `${BASE_PATH}/auth/complete`);
  const [authError, setAuthError] = useState('');
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState(tabFromHash);
  const [meta, setMeta] = useState<AdminMeta | null>(null);
  const [navOpen, setNavOpen] = useState(false);

  const checkSession = useCallback(async () => {
    setChecking(true);
    setAuthError('');
    try {
      const session = await api<{ token: string; user: User }>('/api/auth/session', { method: 'POST', body: {} });
      setUser(session.user);
    } catch {
      setUser(null);
      setLoginError('');
    } finally {
      setChecking(false);
    }
  }, []);

  // Initial session detection. /auth/complete is reached after the OAuth callback sets the cookie.
  useEffect(() => {
    if (completing) return;
    checkSession();
  }, [checkSession, completing]);

  useEffect(() => {
    const onHash = () => { setTab(tabFromHash()); setNavOpen(false); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const completeAuth = useCallback(async () => {
    setAuthError('');
    try {
      const session = await api<{ token: string; user: User }>('/api/auth/session', { method: 'POST', body: {} });
      setUser(session.user);
      setCompleting(false);
      window.history.replaceState(null, '', `${BASE_PATH}/#/dashboard`);
      setTab('dashboard');
      setLoginError('');
    } catch (err) {
      setCompleting(false);
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
      window.history.replaceState(null, '', `${BASE_PATH}/`);
    }
  }, []);

  const isAdmin = user?.role === 'admin';

  const loadMeta = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setMeta(await api<AdminMeta>('/api/admin/meta'));
    } catch {
      /* meta is optional for rendering; pages will surface their own errors */
    }
  }, [isAdmin]);

  useEffect(() => { loadMeta(); }, [loadMeta]);

  const goto = useCallback((next: string) => {
    window.location.hash = `#/${next}`;
    setTab(next);
    setNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const logout = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    setUser(null);
    setMeta(null);
    setLoginError('');
    toast.notify('Signed out.', 'info');
  };

  const handlePasswordLogin = useCallback((signedIn: User) => {
    setUser(signedIn);
    setLoginError('');
    window.history.replaceState(null, '', '/#/dashboard');
    setTab('dashboard');
  }, []);

  const current = useMemo(() => itemFor(tab), [tab]);

  if (completing) {
    return <CompleteScreen error={authError} onComplete={completeAuth} onRetry={completeAuth} />;
  }

  if (checking) {
    return (
      <div className="complete-screen">
        <div className="complete-card">
          <span className="brand-mark" style={{ margin: '0 auto' }}>TI</span>
          <h1>Opening the desk…</h1>
          <p>Checking your admin session.</p>
          <div style={{ marginTop: 16 }}><span className="spinner" /></div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen error={loginError} onSignedIn={handlePasswordLogin} onRetry={() => { setLoginError(''); window.location.reload(); }} />;
  }

  if (!isAdmin) {
    return (
      <div className="complete-screen">
        <div className="complete-card">
          <span className="brand-mark" style={{ margin: '0 auto' }}>TI</span>
          <h1>Admin access required</h1>
          <p style={{ marginTop: 10 }}>
            Signed in as <strong>{user.email}</strong>, but this account does not have the admin role.
            Ask an existing admin to promote your account, then sign in again.
          </p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 20 }}>
            <button className="btn btn-primary" onClick={logout}><LogOut /> Sign out</button>
            <a className="btn" href={SITE_URL}>Open public site</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {navOpen && <div className="sidebar-scrim" onClick={() => setNavOpen(false)} />}
      <aside className={`sidebar ${navOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">TI</span>
          <div className="brand-text"><strong>Tripura Index</strong><span>Editorial Desk</span></div>
        </div>
        <nav className="nav-scroll" aria-label="Admin sections">
          {NAV.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    className={`nav-item ${tab === item.key ? 'active' : ''}`}
                    onClick={() => goto(item.key)}
                    aria-current={tab === item.key ? 'page' : undefined}
                  >
                    <Icon /> {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a href={SITE_URL} target="_blank" rel="noreferrer noopener">View public site <ExternalLink style={{ width: 11, height: 11, display: 'inline', verticalAlign: '-1px' }} /></a>
          <div style={{ marginTop: 4 }}>API: <span className="mono" style={{ color: '#aab5ae' }}>{API_BASE.replace(/^https?:\/\//, '')}</span></div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn icon-btn menu-btn" onClick={() => setNavOpen(true)} aria-label="Open navigation"><Menu /></button>
          <div className="topbar-title">
            <h1>{current.label}</h1>
            <p>{current.hint}</p>
          </div>
          <div className="topbar-spacer" />
          <div className="user-chip" title={`${user.email} · ${user.role}`}>
            <span className="avatar">
              {user.avatar_url ? <img src={user.avatar_url} alt="" /> : (user.name || user.email || '?').slice(0, 1).toUpperCase()}
            </span>
            <div className="user-meta">
              <strong>{user.name || user.email.split('@')[0]}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <button className="btn icon-btn" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut /></button>
        </header>

        <main className="content">
          {tab === 'dashboard' && <Dashboard meta={meta} goto={goto} />}
          {tab === 'analytics' && <AnalyticsPage />}
          {tab === 'news' && <NewsPage meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'jobs' && <ResourcePage config={jobsConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'education' && <ResourcePage config={educationConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'schemes' && <ResourcePage config={schemesConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'events' && <ResourcePage config={eventsConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'tourism' && <ResourcePage config={tourismConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'ads' && <ResourcePage config={adsConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'advertisers' && <ResourcePage config={advertisersConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'sources' && <SourcesPage meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'ingestion' && <IngestionPage />}
          {tab === 'moderation' && <ModerationPage goto={goto} />}
          {tab === 'translations' && <TranslationsPage />}
          {tab === 'seo' && <SeoPage />}
          {tab === 'districts' && <ResourcePage config={districtsConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'categories' && <ResourcePage config={categoriesConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'users' && <ResourcePage config={usersConfig} meta={meta} onMetaRefresh={loadMeta} />}
          {tab === 'logs' && <ResourcePage config={logsConfig} meta={meta} />}
        </main>
      </div>
    </div>
  );
}
