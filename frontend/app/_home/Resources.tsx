import { Heading, titleFor, type Item, type SectionProps } from './shared';
import { t } from '@/lib/i18n';
import styles from '../home.module.css';

type Resource = Item & { source_url?: string; official_url?: string; summary?: string };

function Resources({ items, lang, href, title, empty }: SectionProps<Resource> & { href: string; title: string; empty: string }) {
  return (
    <section>
      <Heading title={title} href={href} link={lang === 'bn' ? 'সব দেখুন' : 'View all'} />
      <div className={styles.rows}>
        {items.length ? items.map(item => (
          <a key={item.id} href={item.source_url || item.official_url || href} className="block py-4">
            <h3 className="font-semibold">{titleFor(item, lang)}</h3>
            <p className={styles.meta}>{item.summary}</p>
          </a>
        )) : <p className={styles.resourceEmpty}>{empty}</p>}
      </div>
    </section>
  );
}

export function Education(props: SectionProps<Resource>) {
  return (
    <Resources
      {...props}
      title={t(props.lang, 'edu')}
      href="/education"
      empty={props.lang === 'bn' ? 'এই মুহূর্তে কোনো যাচাইকৃত শিক্ষা আপডেট নেই।' : 'No verified education updates right now.'}
    />
  );
}

export function Schemes(props: SectionProps<Resource>) {
  return (
    <Resources
      {...props}
      title={t(props.lang, 'schemes')}
      href="/schemes"
      empty={props.lang === 'bn' ? 'এই মুহূর্তে কোনো যাচাইকৃত প্রকল্পের তথ্য নেই।' : 'No verified scheme updates right now.'}
    />
  );
}
