import { AdCard } from '@/components/Cards';
import AdvertisingEnquiry from '@/components/AdvertisingEnquiry';
import { t } from '@/lib/i18n';
import type { Item, SectionProps } from './shared';

export default function Advertising({ items, lang }: SectionProps<Item>) {
  return (
    <>
      {items.length > 0 && (
        <>
          <h2 className="mb-4 text-xl font-semibold">{t(lang, 'ads')}</h2>
          <div className="mb-5 grid gap-5 md:grid-cols-3">
            {items.map(ad => <AdCard key={ad.id} a={ad} lang={lang} />)}
          </div>
        </>
      )}
      <AdvertisingEnquiry lang={lang} />
    </>
  );
}
