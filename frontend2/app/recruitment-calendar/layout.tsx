import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/recruitment-calendar', 'Tripura Recruitment Calendar',
  'Find application opening dates, deadlines and extensions from published recruitment notices.');

export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
