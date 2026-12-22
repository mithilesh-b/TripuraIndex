import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/advertise', 'Advertise in Tripura',
  'Submit a local business, event or service listing for review by Tripura Index.');

export default function AdvertiseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
