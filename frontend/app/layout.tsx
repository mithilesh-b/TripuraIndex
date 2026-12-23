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
import { cookies, headers } from 'next/headers';
import type { Metadata } from 'next';
import { siteUrl } from '@/lib/api';
import { socialImage } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Tripura Index', template: '%s | Tripura Index' },
  description: 'Tripura news with original source links, recruitment notices and deadlines, district guides and places to visit.',
  openGraph: { siteName: 'Tripura Index', type: 'website', images: [socialImage] },
  twitter: { card: 'summary_large_image', images: [socialImage] },
  robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large' } },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
  },
};
export default function Root({ children }: { children: React.ReactNode }) {
  const tourismLang = headers().get('x-tripura-tourism-lang');
  const lang = (tourismLang || cookies().get('ti_lang')?.value) === 'bn' ? 'bn' : 'en';
  return (
    <html lang={lang}>
      <body><Chrome lang={lang}>{children}</Chrome></body>
    </html>
  );
}
