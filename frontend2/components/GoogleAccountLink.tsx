'use client';
import { useState } from 'react';
import { useRemoteData } from '@/lib/useRemoteData';
import { getToken } from '@/lib/auth';

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));

export default function SocialAccountLinks({ googleLinked, facebookLinked }: { googleLinked: boolean; facebookLinked: boolean }) {
  const providers = useRemoteData<{ google: boolean; facebook: boolean; google_mode?: string }>(API + '/api/auth/providers');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const prov = providers.data;
  if (!prov || (!prov.google && !prov.facebook)) return null;
  async function link(provider: 'google' | 'facebook') {
    setBusy(provider);
    setError('');
    try {
      const token = getToken();
      const path = provider === 'google' && prov?.google_mode === 'neon' ? '/api/auth/neon/link' : `/api/auth/${provider}/link`;
      const response = await fetch(API + path, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: '{}',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : `Could not link ${provider}.`);
      if (data.url) { location.assign(data.url); return; }
      throw new Error(`Could not link ${provider}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not link account.');
      setBusy('');
    }
  }
  return (
    <section className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-6">
      <h2 className="font-semibold">Sign-in methods</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">Your saved items and preferences are shared across linked Google and Facebook accounts.</p>
      <div className="mt-4 grid gap-3">
        {prov.google && (
          googleLinked
            ? <p className="text-sm"><b>Google</b> is linked to this account.</p>
            : <button type="button" disabled={!!busy} onClick={() => link('google')} className="btn btn-teal w-fit disabled:opacity-50">{busy === 'google' ? 'Opening Google…' : 'Link Google account'}</button>
        )}
        {prov.facebook && (
          facebookLinked
            ? <p className="text-sm"><b>Facebook</b> is linked to this account.</p>
            : <button type="button" disabled={!!busy} onClick={() => link('facebook')} className="btn w-fit disabled:opacity-50">{busy === 'facebook' ? 'Opening Facebook…' : 'Link Facebook account'}</button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </section>
  );
}
