'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Bell, Bookmark, Globe2 } from 'lucide-react';
import { LogoMark } from './Logo';
import { AUTH_STRINGS } from '@/lib/auth';

export default function AuthShell({ title, subtitle, children, switchText, switchHref, switchLabel }: { title: string; subtitle: string; children: any; switchText?: string; switchHref?: string; switchLabel?: string }) {
  const [bn, setBn] = useState(false);
  useEffect(() => { setBn(document.cookie.includes('ti_lang=bn')); }, []);
  const s = AUTH_STRINGS[bn ? 'bn' : 'en'];
  return (
    <div className="site-page container-x py-8 md:py-14">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] shadow-none lg:grid-cols-[1fr_1.05fr]">
        <aside className="auth-aside hidden flex-col justify-between p-10 lg:flex">
          <div>
            <span className="inline-flex rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-2"><LogoMark height={52} /></span>
            <h2 className="mt-8 text-3xl font-semibold leading-tight">{bn ? 'ত্রিপুরার প্রবেশদ্বার' : <>Your Gateway<br />to Tripura.</>}</h2>
            <ul className="mt-8 space-y-4 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              <li className="flex gap-3"><Check className="mt-0.5 shrink-0 text-[var(--accent)]" size={17} />{s.benefits[0]}</li>
              <li className="flex gap-3"><Bookmark className="mt-0.5 shrink-0 text-[var(--accent)]" size={17} />{s.benefits[1]}</li>
              <li className="flex gap-3"><Bell className="mt-0.5 shrink-0 text-[var(--accent)]" size={17} />{s.benefits[2]}</li>
              <li className="flex gap-3"><Globe2 className="mt-0.5 shrink-0 text-[var(--accent)]" size={17} />{bn ? 'English ও বাংলায় পুরো ওয়েবসাইট' : 'The whole website in English & Bengali'}</li>
            </ul>
          </div>
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">{s.freeNote}</p>
        </aside>
        <section className="p-6 sm:p-10">
          <div className="mb-6 flex justify-center lg:hidden"><LogoMark height={52} /></div>
          <p className="ui-eyebrow">Tripura Index</p>
          <h1 className="ui-title mt-2">{title}</h1>
          <p className="ui-subtitle mt-3">{subtitle}</p>
          <p className="mt-4 inline-flex items-center gap-2 border border-[var(--rule)] px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--accent)]">{s.free} · {bn ? 'কোনো কার্ড লাগবে না' : 'No card required'}</p>
          {children}
          {switchText && switchHref && switchLabel && <p className="mt-6 text-center text-sm text-[var(--muted)]">{switchText} <Link href={switchHref} className="font-semibold text-[var(--accent)] hover:underline">{switchLabel}</Link></p>}
          <p className="mt-3 text-center"><Link href="/" className="text-sm text-[var(--muted)] hover:text-[var(--accent)]">{s.continueFree} →</Link></p>
        </section>
      </div>
    </div>
  );
}
