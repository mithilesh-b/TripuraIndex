'use client';
import { AlertTriangle } from 'lucide-react';
import { AUTH_STRINGS } from '@/lib/auth';
import { LoadingRegion, Skeleton } from './Skeleton';
import { useRemoteData } from '@/lib/useRemoteData';

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));

function GoogleG() {
  return <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>;
}

function FacebookLogo() {
  return <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.026 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>;
}

type Providers = { google: boolean; facebook: boolean; google_mode?: string };

export default function SocialAuth({ lang }: { lang: 'en' | 'bn'; onError?: (m: string) => void }) {
  const resource = useRemoteData<Providers>(API + '/api/auth/providers');
  const prov = resource.data;
  const unreachable = !!resource.error;
  const s = AUTH_STRINGS[lang];
  const bn = lang === 'bn';
  const next = (() => {
    try {
      const n = new URLSearchParams(location.search).get('next');
      return n && n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') ? `?next=${encodeURIComponent(n)}` : '';
    } catch { return ''; }
  })();
  const cls = 'w-full inline-flex items-center justify-center gap-2.5 rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] py-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]';
  const dis = ' opacity-60 cursor-not-allowed';
  return (
    <div>
      <div className="my-5 flex items-center gap-3" role="separator"><span className="h-px flex-1 bg-[var(--rule)]" /><span className="text-xs font-medium text-[var(--muted)]">{s.orContinue}</span><span className="h-px flex-1 bg-[var(--rule)]" /></div>
      {resource.loading ? (
        <LoadingRegion label={bn ? 'সাইন-ইন বিকল্প লোড হচ্ছে…' : 'Loading sign-in options…'}>
          <div className="grid gap-2.5"><Skeleton className="h-11 w-full !rounded-[2px]" /><Skeleton className="h-11 w-full !rounded-[2px]" /></div>
        </LoadingRegion>
      ) : (
        <div className="grid gap-2.5">
          {prov?.google ? <a href={`${API}/api/auth/google/login${next}`} className={cls}><GoogleG />{s.google}</a>
            : <button type="button" disabled className={`${cls}${dis}`}><GoogleG />{s.google}</button>}
          {prov?.facebook ? <a href={`${API}/api/auth/facebook/login${next}`} className={cls}><FacebookLogo />{s.facebook}</a>
            : <button type="button" disabled className={`${cls}${dis}`}><FacebookLogo />{s.facebook}</button>}
        </div>
      )}
      {unreachable && <p className="mt-2.5 flex items-start justify-center gap-1.5 text-center text-[11px] text-red-600" role="alert"><AlertTriangle size={13} className="mt-px shrink-0" />{bn ? 'সাইন-ইন সার্ভারে পৌঁছানো যাচ্ছে না। নিশ্চিত করুন ব্যাকএন্ড চলছে (পোর্ট ৮০০০), তারপর রিফ্রেশ করুন।' : 'Can\'t reach the sign-in server. Make sure the backend is running (port 8000), then refresh.'}</p>}
      {unreachable && <button type="button" onClick={resource.reload} className="mx-auto mt-2 block text-xs font-medium text-[var(--accent)] underline">{bn ? 'আবার চেষ্টা করুন' : 'Retry'}</button>}
      {prov && (!prov.google || !prov.facebook) && <div className="mt-3 space-y-1 text-center text-[11px] leading-relaxed text-[var(--muted)]">
        {!prov.google && <p>{bn ? 'Google: সেটআপ প্রয়োজন — সাইটের মালিককে GOOGLE_CLIENT_ID ও GOOGLE_CLIENT_SECRET যোগ করতে হবে।' : 'Google: setup required — site owner must add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'}</p>}
        {!prov.facebook && <p>{bn ? 'Facebook: সেটআপ প্রয়োজন — সাইটের মালিককে FACEBOOK_CLIENT_ID ও FACEBOOK_CLIENT_SECRET যোগ করতে হবে।' : 'Facebook: setup required — site owner must add FACEBOOK_CLIENT_ID and FACEBOOK_CLIENT_SECRET.'}</p>}
      </div>}
    </div>
  );
}
