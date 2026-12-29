import { api } from '@/lib/api';
import { detailPath, noIndex, pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const ad = await api(`/api/advertisements-by-slug/${encodeURIComponent(params.slug)}`);
  if (!ad) return { title: 'Advertisement Unavailable', robots: noIndex };
  const current = !ad.valid_to || ad.valid_to >= new Date().toISOString().slice(0, 10);
  return pageMetadata(detailPath('advertisements', ad.slug), ad.title, ad.description || 'Sponsored local listing on Tripura Index.', current);
}

export default function AdvertisementLayout({ children }: { children: React.ReactNode }) {
  return children;
}
