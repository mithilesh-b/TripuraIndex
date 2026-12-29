'use client';

import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Refresh server-rendered listings without clearing their current content. */
export default function ContentRefresh({ pauseWhile }: { pauseWhile?: string } = {}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible' || (pauseWhile && document.querySelector(pauseWhile))) return;
      startTransition(() => router.refresh());
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router, pauseWhile]);
  return null;
}
