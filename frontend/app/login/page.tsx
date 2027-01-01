'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import SocialAuth from '@/components/SocialAuth';
import { AUTH_STRINGS, getToken } from '@/lib/auth';

export default function Page() {
  const [bn, setBn] = useState(false);
  const [err, setErr] = useState('');
  const s = AUTH_STRINGS[bn ? 'bn' : 'en'];
  useEffect(() => {
    setBn(document.cookie.includes('ti_lang=bn'));
    if (getToken()) location.replace('/account');
    const er = new URLSearchParams(location.search).get('error');
    if (er) {
      setErr(
        er === 'google_not_configured' ? 'Google sign-in is not configured by the site owner yet.'
          : er === 'facebook_not_configured' ? 'Facebook sign-in is not configured by the site owner yet.'
            : er === 'email_required' ? 'Facebook did not share an email address. Allow email access and try again.'
              : er === 'account_link_required' ? 'This social account is linked to a different account.'
                : er === 'invalid_state' ? 'Sign-in session expired. Please try again.'
                  : 'Social sign-in failed. Please try again.',
      );
    }
  }, []);
  return (
    <AuthShell
      title={s.welcomeBack}
      subtitle={s.welcomeSub}
    >
      {err && <div role="alert" className="mt-6 rounded-[2px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{err}</div>}
      <div className="mt-7"><SocialAuth lang={bn ? 'bn' : 'en'} /></div>
      <p className="mt-4 text-center text-xs leading-relaxed text-[var(--muted)]">{s.terms}{' '}<Link href="/editorial-policy" className="font-semibold text-[var(--accent)] hover:underline">Editorial policy</Link></p>
    </AuthShell>
  );
}
