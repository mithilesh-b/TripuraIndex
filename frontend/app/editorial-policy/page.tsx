import { Crumb } from '@/components/Cards';
import { cookies } from 'next/headers';
import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/editorial-policy', 'Editorial and Source Methodology', 'How Tripura Index collects, verifies and attributes published information.');
export default function Page() {
  const bn = cookies().get('ti_lang')?.value === 'bn';
  const S = ({ h, children }: any) => (
    <section className="mt-10">
      <div className="ui-section-title"><h2>{h}</h2></div>
      <div className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-[var(--muted)] [&_p]:whitespace-pre-line">{children}</div>
    </section>
  );
  return (
    <div className="site-page container-x max-w-4xl py-8 md:py-10">
      <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'সম্পাদকীয় নীতি' : 'Editorial Policy' }]} />
      <p className="ui-eyebrow">{bn ? 'আস্থা ও স্বচ্ছতা' : 'Trust & transparency'}</p>
      <h1 className="ui-title mt-2">{bn ? 'সম্পাদকীয় ও উৎস পদ্ধতি' : 'Editorial & Source Methodology'}</h1>
      <p className="ui-subtitle mt-3 max-w-3xl">
        Tripura Index (tripuraindex.in) is an information platform for Tripura. Automatic news collection uses government source metadata by default and checks robots.txt. We do not bypass paywalls, CAPTCHAs or authentication, and we do not republish full copyrighted articles or photos without permission.
      </p>
      <S h={bn ? 'খবর কীভাবে কাজ করে' : 'How news works'}><p>Every two hours by default, the collector checks enabled sources for titles, links and dates, then classifies and deduplicates new items. It does not copy feed descriptions, article text or publisher photos. Each item links to its source. Source access and publication depend on the source configuration and review status.</p></S>
      <S h={bn ? 'চাকরি কীভাবে কাজ করে' : 'How jobs work'}><p>Official recruitment PDFs take priority. We extract text (PyMuPDF; OCR fallback for scans in the worker) and structured fields with page-level evidence. Missing fields display “Not specified in official notification” — we never invent vacancies, dates, salary or eligibility. Deadline changes from corrigenda update the calendar and preserve update history.</p></S>
      <S h={bn ? 'জেলা ও মানচিত্র' : 'Districts & maps'}><p>District boundaries come from the open india-maps-data GeoJSON (Census/LGD-derived, simplified for the web) with attribution on map pages. Markers show district-level information at boundary centroids — we do not invent point coordinates. Map tiles are OpenStreetMap (© OSM contributors).</p></S>
      <S h={bn ? 'বিজ্ঞাপন' : 'Advertisements'}><p>All advertisements require moderation and are always labelled “Sponsored”. They are never disguised as independent news.</p></S>
      <S h={bn ? 'সংশোধন ও অপসারণ' : 'Corrections & takedown'}><p>Found an error? Use “Report correction” on any story or advertisement, or contact the operations team via the account page. Verified corrections are applied and logged; incorrect records are withdrawn.</p></S>
      <S h={bn ? 'AI স্বচ্ছতা' : 'AI transparency'}><p>AI may be used for classification, translation and the “Ask Tripura Index” assistant (retrieval-grounded in this database, with source links on every answer). AI output is never the sole source of a fact: jobs cite official notifications and news cites publishers. If the database has no verified answer, the assistant says so instead of inventing one.</p></S>
      <S h="News photographs"><p>News photographs come from a reviewed local library with recorded authors, sources and reuse licenses. The current headline and named subject determine the match. Topic photographs are visibly labelled illustrative and do not depict the reported event. When no relevant licensed match exists, the page shows a placeholder. Publisher image URLs and a permission flag alone do not authorize republication.</p><p>See <a href="/photo-credits" className="text-[var(--accent)] underline">photo credits and licenses</a> for the reviewed source revision and changes. CC BY-SA previews and displayed crops retain that license. Open licensing cannot guarantee that a claim will never be made. Article-specific event photographs require their own verified permission and association.</p></S>
    </div>
  );
}
