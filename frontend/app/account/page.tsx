'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSWRConfig } from 'swr';
import { BadgeCheck, Shield, Trash2, LogOut, Bookmark, Bell } from 'lucide-react';
import { getToken, clearToken } from '@/lib/auth';
import PageSkeleton from '@/components/PageSkeleton';
import { useRemoteData } from '@/lib/useRemoteData';
import SocialAccountLinks from '@/components/GoogleAccountLink';

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));
async function authed(path: string, opts: any = {}) {
  const t = getToken();
  return fetch(API + path, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, ...opts });
}

export default function Page() {
  const { mutate: globalMutate } = useSWRConfig();
  const [topics, setTopics] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [lang, setLang] = useState('en');
  const [district, setDistrict] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const account = useRemoteData<any>(API + '/api/me', true);
  const districtsResource = useRemoteData<any[]>(API + '/api/districts');
  const districts = Array.isArray(districtsResource.data) ? districtsResource.data : [];
  useEffect(() => {
    if (account.status === 401 || account.status === 403) { location.replace('/login'); return; }
    const j = account.data;
    if (j?.user) { setName(j.user.name || ''); setLang(j.user.lang || 'en'); setDistrict(j.user.district_slug || ''); }
  }, [account.data, account.status]);
  if (account.error && account.status !== 401 && account.status !== 403 && !account.data) {
    return <div className="site-page container-x max-w-5xl py-8 md:py-10"><h1 className="ui-title">Could not load your account</h1><p className="mt-4 text-[var(--muted)]" role="alert">Please check your connection and try again.</p><button onClick={account.reload} className="btn btn-teal mt-5">Retry</button></div>;
  }
  if (!account.data) return <PageSkeleton shape="account" />;
  const me = account.data;
  const u = me.user;
  const providerLabel = u.auth_provider === 'facebook' ? 'Facebook' : ['google', 'neon_google'].includes(u.auth_provider) ? 'Google' : 'Google / Facebook';
  async function saveProfile(e: any) {
    e.preventDefault();
    const r = await authed('/api/me', { method: 'PATCH', body: JSON.stringify({ name, lang, district_slug: district || null }) });
    const j = await r.json();
    if (r.ok) { await account.mutate({ ...me, user: j.user }, { revalidate: false }); if (lang) document.cookie = `ti_lang=${lang};path=/;max-age=31536000`; setMsg('Profile saved.'); } else setMsg(j.detail || 'Could not save');
  }
  async function sub(e: any) {
    e.preventDefault();
    await authed('/api/notifications/subscribe', { method: 'POST', body: JSON.stringify({ topics }) });
    setMsg('Notification preferences saved.');
  }
  async function logout() {
    await fetch(API + '/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    clearToken();
    await globalMutate(() => true, undefined, { revalidate: false });
    location.href = '/login';
  }
  async function del() {
    if (!confirmDel) return;
    const r = await authed('/api/auth/account', { method: 'DELETE', body: '{}' });
    if (r.ok) { clearToken(); await globalMutate(() => true, undefined, { revalidate: false }); location.href = '/login'; }
    else { const j = await r.json().catch(() => ({})); setMsg(j.detail || 'Could not delete account'); }
  }
  function toggle(x: string) { setTopics(topics.includes(x) ? topics.filter(y => y !== x) : [...topics, x]); }
  return (
    <div className="site-page container-x py-8 md:py-10 max-w-5xl">
      <p className="ui-eyebrow">Account</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="ui-title">Hello, {u.name || u.email}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
            {u.email}
            <span className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold"><BadgeCheck size={15} />Verified</span>
            <span>· Signed in with {providerLabel} · Free account</span>
          </p>
        </div>
        <button className="btn text-sm" onClick={logout}><LogOut size={15} />Logout</button>
      </div>
      {msg && <p className="mt-5 border border-[var(--rule)] border-l-[3px] border-l-[var(--accent)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--accent)]" role="status">{msg}</p>}
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <form onSubmit={saveProfile} className="grid content-start gap-3 rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-6">
          <h2 className="font-semibold">Profile</h2>
          <label className="text-sm font-semibold">Name<input value={name} onChange={e => setName(e.target.value)} className="input mt-1" /></label>
          <label className="text-sm font-semibold">Preferred language<select value={lang} onChange={e => setLang(e.target.value)} className="input mt-1"><option value="en">English</option><option value="bn">বাংলা</option></select></label>
          <label className="text-sm font-semibold">Preferred district<select value={district} onChange={e => setDistrict(e.target.value)} className="input mt-1" disabled={districtsResource.loading}><option value="">{districtsResource.loading ? 'Loading districts…' : 'No preference'}</option>{districts.map((d: any) => <option key={d.id} value={d.slug}>{d.name}</option>)}</select></label>
          <button className="btn btn-teal w-fit text-sm">Save profile</button>
          <h3 className="mt-4 flex items-center gap-2 font-semibold"><Bookmark size={16} className="text-[var(--accent)]" />Saved items</h3>
          {me.bookmarks?.length ? me.bookmarks.map((b: any) => <p key={b.id} className="text-sm">{b.item_type}: {b.item_id}</p>) : <p className="text-sm text-[var(--muted)]">No saved items yet. Use Save on news and job pages.</p>}
          <div className="mt-3 flex flex-wrap gap-2"><Link href="/recruitment-calendar" className="btn btn-teal text-sm">Recruitment calendar</Link><Link href="/advertise" className="btn text-sm">Place advertisement</Link></div>
        </form>
        <div className="grid content-start gap-5">
          <form onSubmit={sub} className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-6">
            <h2 className="flex items-center gap-2 font-semibold"><Bell size={17} className="text-[var(--accent)]" />Notification preferences</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">In-app notifications; push delivery activates when a push service is configured. Never sent without consent — unsubscribe anytime here.</p>
            {['Breaking news', 'District news', 'Government jobs', 'Private jobs', 'Apprenticeships', 'Recruitment deadlines', 'Advertisement offers', 'Education updates'].map(x => <label key={x} className="mt-3 flex gap-2 text-sm"><input type="checkbox" checked={topics.includes(x)} onChange={() => toggle(x)} className="accent-[var(--accent)]" />{x}</label>)}
            <button className="btn btn-teal mt-5 text-sm">Save preferences</button>
          </form>
          <SocialAccountLinks googleLinked={!!u.google_linked} facebookLinked={!!u.facebook_linked} />
          <div className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-6">
            <h2 className="flex items-center gap-2 font-semibold"><Shield size={17} className="text-[var(--accent)]" />Security</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">Sign-in uses Google or Facebook only. There is no Tripura Index password to manage or reset.</p>
          </div>
          <div className="rounded-[2px] border border-[var(--rule)] border-l-[3px] border-l-red-600 bg-[var(--surface)] p-6">
            <h2 className="flex items-center gap-2 font-semibold text-red-700 dark:text-red-400"><Trash2 size={17} />Delete account</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Permanently deletes your account, saved items and conversations. This cannot be undone.</p>
            <label className="mt-3 flex gap-2 text-sm"><input type="checkbox" checked={confirmDel} onChange={e => setConfirmDel(e.target.checked)} className="accent-red-600" />I understand this is permanent</label>
            <button disabled={!confirmDel} onClick={del} className="btn mt-3 text-sm !bg-red-600 disabled:opacity-50">Delete my account</button>
          </div>
        </div>
      </div>
      {u.role === 'admin' && <Link href="/admin" className="btn mt-8">Open Admin Dashboard →</Link>}
    </div>
  );
}
