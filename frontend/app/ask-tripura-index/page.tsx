'use client';
import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { requestOpenAsk } from '@/components/AskPanel';
import { StatusSkeleton } from '@/components/PageSkeleton';
// Ask Tripura Index is a global right-side panel (see components/AskPanel.tsx), not a page.
// This route only exists so old links/bookmarks land somewhere sensible: it queues the panel
// (with optional ?job=<slug> context) and returns the user to the page they came from (home fallback).
function Inner() {
  const router = useRouter();
  const sp = useSearchParams();
  useEffect(() => {
    const job = sp.get('job') || undefined;
    const question = sp.get('q') || undefined;
    requestOpenAsk({ job_slug: job, question });
    const back = sessionStorage.getItem('ti:ask-return') || '/';
    sessionStorage.removeItem('ti:ask-return');
    router.replace(back.startsWith('/') && !back.startsWith('//') ? back : '/');
  }, [router, sp]);
  return <StatusSkeleton label="Opening Ask Tripura Index…" />;
}
export default function Page() { return <Suspense fallback={<StatusSkeleton label="Opening Ask Tripura Index…" />}><Inner /></Suspense>; }
