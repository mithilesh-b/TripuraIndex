import { AdCard } from '@/components/Cards';
import { t } from '@/lib/i18n';
import type { Item, SectionProps } from './shared';
import styles from '../home.module.css';

export default function Advertising({ items, lang }: SectionProps<Item>) {
  if (!items.length) return null;
  return (
    <>
      <h2 className={styles.adsHeading}>{t(lang, 'ads')}</h2>
      <div className={`${styles.adsGrid} grid gap-5 md:grid-cols-3`}>
        {items.map(ad => <AdCard key={ad.id} a={ad} lang={lang} />)}
      </div>
    </>
  );
}
