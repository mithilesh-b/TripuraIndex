'use client';
import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Phone } from 'lucide-react';
import ContentImage from '@/components/ContentImage';
import { BnPending, Crumb } from '@/components/Cards';
import PageSkeleton from '@/components/PageSkeleton';
import { useRemoteData } from '@/lib/useRemoteData';
const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));
export default function Page(props: { params: Promise<{ slug: string }> }) {
  const params = use(props.params);
  const resource = useRemoteData<any>(`${API}/api/advertisements-by-slug/${params.slug}`);
  const a = resource.data;
  const [sent, setSent] = useState(false);
  useEffect(() => {
    setSent(false);
    fetch(`${API}/api/ads/${params.slug}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'impression' }) }).catch(() => {});
  }, [params.slug]);
  if (resource.error) return <div className="site-page container-x max-w-4xl py-8 md:py-10"><h1 className="ui-title">{resource.status===404?'Advertisement unavailable':'Could not load advertisement'}</h1><p className="mt-4 text-[var(--muted)]" role="alert">{resource.status===404?'This advertisement may have expired or been removed.':'Please check your connection and try again.'}</p><div className="mt-5 flex gap-4"><button onClick={resource.reload} className="btn btn-teal">Retry</button><Link href="/advertisements" className="btn">Browse advertisements</Link></div></div>;
  if (resource.loading || !a) return <PageSkeleton shape="ad-detail" />;
  async function enquire() { await fetch(`${API}/api/ads/enquire/${a.slug}`, { method: 'POST' }).catch(() => {}); setSent(true); }
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <Crumb items={[{ label: 'Home', href: '/' }, { label: 'Advertisements', href: '/advertisements' }, { label: a.title }]} />
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Sponsored{a.business_name ? ` · ${a.business_name}` : ''}</p>
      <h1 className="ui-title mt-2">{a.title}</h1>
      <p className="ui-meta mt-3">
        {a.category && <span>{a.category}</span>}
        {(a.valid_from || a.valid_to) && <span>Valid {a.valid_from || '—'} → {a.valid_to || '—'}</span>}
        {(a.locality || a.district_slug) && <span>{a.locality || a.district_slug}</span>}
      </p>
      <BnPending item={a} lang="en" />
      {a.image_url && <figure className="mt-6"><ContentImage src={a.image_url} alt={a.title} className="aspect-video w-full object-contain" /></figure>}
      {a.description && <p className="mt-6 max-w-3xl text-[15px] leading-relaxed">{a.description}</p>}
      {a.offer && <div className="mt-6 rounded-lg border border-line bg-white p-5 dark:border-slate-700 dark:bg-transparent"><p className="font-semibold">Offer</p><p className="mt-1 text-sm text-[var(--muted)]">{a.offer}</p></div>}
      <section className="mt-8" aria-label="Advertisement details">
        <div className="ui-section-title"><h2>Details</h2></div>
        <dl className="ui-rows text-sm">
          {a.category && <div className="flex flex-wrap gap-x-6 py-3"><dt className="w-36 shrink-0 font-semibold">Category</dt><dd>{a.category}</dd></div>}
          <div className="flex flex-wrap gap-x-6 py-3"><dt className="w-36 shrink-0 font-semibold">Validity</dt><dd>{a.valid_from || '—'} → {a.valid_to || '—'}</dd></div>
          <div className="flex flex-wrap gap-x-6 py-3"><dt className="w-36 shrink-0 font-semibold">Location</dt><dd>{a.locality || a.district_slug || 'Tripura'}</dd></div>
          {a.terms && <div className="flex flex-wrap gap-x-6 py-3"><dt className="w-36 shrink-0 font-semibold">Terms</dt><dd className="text-[var(--muted)]">{a.terms}</dd></div>}
        </dl>
      </section>
      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        {a.link_url && <a href={a.link_url} target="_blank" rel="noopener" className="btn !bg-teal-700 hover:!bg-teal-800" onClick={() => fetch(`${API}/api/ads/${a.slug}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'click' }) })}>Visit advertiser<ArrowUpRight size={15} aria-hidden /></a>}
        {a.phone && <a href={`tel:${a.phone}`} className="btn !bg-transparent !text-[var(--accent)] border border-[var(--rule)] hover:border-[var(--accent)]"><Phone size={15} aria-hidden />Call</a>}
        <button onClick={enquire} className="btn !bg-transparent !text-[var(--accent)] border border-[var(--rule)] hover:border-[var(--accent)]">{sent ? 'Enquiry sent ✓' : 'Send enquiry'}</button>
        <Link href="/editorial-policy" className="text-sm font-medium text-[var(--accent)] hover:underline">Report this advertisement</Link>
      </div>
    </div>
  );
}
