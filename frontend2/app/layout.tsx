import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import '@fontsource/hind-siliguri/bengali-400.css';
import '@fontsource/hind-siliguri/bengali-500.css';
import '@fontsource/hind-siliguri/bengali-600.css';
import '@fontsource/hind-siliguri/bengali-700.css';
import '@fontsource-variable/newsreader/wght.css';
import '@fontsource/noto-serif-bengali/600.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './globals.css';
import Chrome from '@/components/Chrome';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import SWRProvider from '@/components/SWRProvider';
import { Suspense } from 'react';
import { cookies, headers } from 'next/headers';
import type { Metadata } from 'next';
import { siteUrl } from '@/lib/api';
import { socialImage, siteGraph } from '@/lib/seo';
import { JsonLd } from '@/components/Cards';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'TripuraIndex – Tripura Govt Jobs, News & Tourism', template: '%s | Tripura Index' },
  description: 'Tripura news with original source links, recruitment notices and deadlines, district guides and places to visit.',
  openGraph: { siteName: 'Tripura Index', type: 'website', locale: 'en_IN', alternateLocale: ['bn_IN'], images: [socialImage] },
  twitter: { card: 'summary_large_image', images: [socialImage] },
  robots: {
    index: true, follow: true,
    googleBot: {
      index: true, follow: true,
      'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
  },
};
export default async function Root({ children }: { children: React.ReactNode }) {
  const tourismLang = (await headers()).get('x-tripura-tourism-lang');
  const cookieStore = await cookies();
  const lang = (tourismLang || cookieStore.get('ti_lang')?.value) === 'bn' ? 'bn' : 'en';
  const dark = cookieStore.get('ti_theme')?.value === 'dark';
  return (
    <html lang={lang} className={dark ? 'dark' : undefined}>
      <body>
        <JsonLd data={siteGraph()} />
        <SWRProvider>
          <Chrome lang={lang} initialDark={dark}>{children}</Chrome>
          <Suspense fallback={null}><AnalyticsTracker /></Suspense>
        </SWRProvider>
      </body>
    </html>
  );
}
