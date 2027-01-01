import { Crumb } from '@/components/Cards';
import ExploreMap from '@/components/ExploreMap';
import { cookies } from 'next/headers';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
import { pageMetadata } from '@/lib/seo';
export const metadata: Metadata = pageMetadata('/explore-tripura', 'Explore the Tripura District Map', 'Use the interactive Tripura map to locate districts and browse local news, jobs, events and promotions.');
export default async function Page() {
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  return (
    <div className="site-page container-x py-8 md:py-10">
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'ত্রিপুরা মানচিত্র' : 'Explore Tripura' }]} />
      <p className="ui-eyebrow">{bn ? 'মানচিত্র' : 'Map'}</p>
      <h1 className="ui-title mt-2">{bn ? 'ত্রিপুরা মানচিত্র অন্বেষণ' : 'Explore Tripura'}</h1>
      <p className="ui-subtitle mt-3 max-w-2xl">{bn ? 'জেলা সীমানা, খবর, চাকরি ও প্রচার স্তর চালু/বন্ধ করুন। মার্কারগুলো যাচাইকৃত জেলা সীমানা থেকে প্রাপ্ত জেলা কেন্দ্রে বসানো — কোনো মনগড়া স্থানাঙ্ক নয়।' : 'Toggle district boundaries, news, jobs and promotions. Markers sit at district centroids derived from verified boundaries — no invented coordinates.'}</p>
      <div className="mt-8"><ExploreMap lang={lang} /></div>
    </div>
  );
}
