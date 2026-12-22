import { Heading, titleFor, type Item, type SectionProps } from './shared';
import { t } from '@/lib/i18n';
import styles from '../home.module.css';

type Resource = Item & { source_url?: string; official_url?: string; summary?: string };

function Resources({ items, lang, href, title }: SectionProps<Resource> & { href: string; title: string }) {
  if (!items.length) return null;
  return (
    <section>
      <Heading title={title} href={href} link={lang === 'bn' ? 'সব দেখুন' : 'View all'} />
      <div className={styles.rows}>
        {items.map(item => (
          <a key={item.id} href={item.source_url || item.official_url || href} className="block py-4">
            <h3 className="font-semibold">{titleFor(item, lang)}</h3>
            <p className={styles.meta}>{item.summary}</p>
          </a>
        ))}
      </div>
    </section>
  );
}

export function Education(props: SectionProps<Resource>) {
  return <Resources {...props} title={t(props.lang, 'edu')} href="/education" />;
}

export function Schemes(props: SectionProps<Resource>) {
  return <Resources {...props} title={t(props.lang, 'schemes')} href="/schemes" />;
}
