'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

const API = (((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''))).replace(/\/+$/, '');
const ENABLED = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== 'false';
const ID_RE = /^[A-Za-z0-9_-]{8,128}$/;
const SKIP_PREFIXES = ['/api', '/admin', '/auth', '/_next', '/static', '/assets'];

function randomId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    /* fall through */
  }
  return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function visitorId(): string {
  try {
    const existing = window.localStorage.getItem('ti_vid');
    if (existing && ID_RE.test(existing)) return existing;
    const created = randomId();
    window.localStorage.setItem('ti_vid', created);
    return created;
  } catch {
    return randomId();
  }
}

function sessionId(): string {
  const now = Date.now();
  try {
    const raw = window.sessionStorage.getItem('ti_sid');
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string; last?: number };
      if (parsed?.id && ID_RE.test(parsed.id) && now - Number(parsed.last || 0) < 30 * 60 * 1000) {
        window.sessionStorage.setItem('ti_sid', JSON.stringify({ id: parsed.id, last: now }));
        return parsed.id;
      }
    }
    const created = randomId();
    window.sessionStorage.setItem('ti_sid', JSON.stringify({ id: created, last: now }));
    return created;
  } catch {
    return randomId();
  }
}

function externalReferrer(): string {
  if (!document.referrer) return '';
  try {
    const ref = new URL(document.referrer);
    const own = window.location.hostname.replace(/^www\./, '');
    const from = ref.hostname.replace(/^www\./, '');
    if (from === own || from.endsWith(`.${own}`)) return '';
    return ref.href.slice(0, 2000);
  } catch {
    return '';
  }
}

function trackedPath(pathname: string): boolean {
  if (!pathname.startsWith('/')) return false;
  if (pathname !== '/' && pathname.endsWith('/')) return trackedPath(pathname.replace(/\/+$/, ''));
  for (const prefix of SKIP_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return false;
  }
  return !/\.(?:png|jpe?g|gif|webp|svg|ico|css|js|mjs|map|woff2?|ttf|txt|xml|json|pdf|zip)$/i.test(pathname);
}

export default function AnalyticsTracker() {
  const pathname = usePathname() || '/';
  const searchParams = useSearchParams();
  const search = searchParams?.toString() || '';
  const lastKey = useRef('');
  const sentFirst = useRef(false);

  useEffect(() => {
    if (!ENABLED) return;
    const path = pathname || '/';
    if (!trackedPath(path)) return;
    const key = `${path}?${search}`;
    if (lastKey.current === key) return;
    lastKey.current = key;

    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === '1' || nav.globalPrivacyControl === true) return;

    const params = new URLSearchParams(search);
    const first = !sentFirst.current;
    sentFirst.current = true;

    const payload = {
      path,
      title: document.title.slice(0, 300),
      visitor_id: visitorId(),
      session_id: sessionId(),
      referrer: first ? externalReferrer() : '',
      host: window.location.hostname,
      utm_source: params.get('utm_source') || undefined,
      utm_medium: params.get('utm_medium') || undefined,
      utm_campaign: params.get('utm_campaign') || undefined,
      language: document.documentElement.lang || navigator.language || undefined,
    };

    try {
      void fetch(`${API}/api/analytics/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: 'omit',
      }).catch(() => undefined);
    } catch {
      /* analytics must never break page rendering */
    }
  }, [pathname, search]);

  return null;
}
