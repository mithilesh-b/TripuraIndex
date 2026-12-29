import { api, fmtDate } from '@/lib/api';
import { Crumb } from '@/components/Cards';
import ContentImage from '@/components/ContentImage';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { cookies } from 'next/headers';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import { t } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import styles from './advertisements.module.css';

export const dynamic = 'force-dynamic';
export const metadata = pageMetadata('/advertisements', 'Advertisements in Tripura', 'Browse sponsored local offers, events and promotions from Tripura businesses.');

export default async function Page(props: any) {
  const searchParams = await props.searchParams;
  const lang = (await cookies()).get('ti_lang')?.value === 'bn' ? 'bn' : 'en';
  const bn = lang === 'bn';
  const qs = new URLSearchParams(searchParams || {});
  const [data, cats, districts] = await Promise.all([
    api(`/api/advertisements?limit=60&${qs}`),
    api('/api/categories?kind=advertisement'),
    api('/api/districts'),
  ]);
  const items = data?.items || [];
  const selectedCategory = typeof searchParams?.category === 'string' ? searchParams.category : '';
  const selectedDistrict = typeof searchParams?.district === 'string' ? searchParams.district : '';
  return (
    <div lang={lang} className={styles.shell}>
      <div className={`container-x ${styles.page}`}>
        <Crumb items={[{ label: bn ? 'হোম' : 'Home', href: '/' }, { label: bn ? 'বিজ্ঞাপন' : 'Advertise in Tripura' }]} />
        <header>
          <span className={styles.kicker}>{bn ? 'বিজ্ঞাপন' : 'Advertise'}</span>
          <div className={styles.mastheadRow}>
            <div className={styles.mastheadCopy}>
              <h1 className={styles.title}>{bn ? 'ত্রিপুরায় বিজ্ঞাপন' : 'Advertise in Tripura'}</h1>
              <p className={styles.subtitle}>
                {bn ? 'স্থানীয় অফার ও প্রচার। প্রতিটি বিজ্ঞাপন “স্পনসরড” হিসেবে লেবেল করা হয় এবং প্রকাশের আগে মডারেট করা হয়।' : 'Local offers and promotions. Every advertisement is labelled “Sponsored” and moderated before publishing.'}
              </p>
            </div>
            <Link href="/advertise" className={styles.cta}>
              {bn ? 'বিজ্ঞাপন দিন' : 'Place an advertisement'}<Icon icon={ArrowRight01Icon} size={15} />
            </Link>
          </div>
        </header>
        <form className={styles.filters} aria-label={bn ? 'ফিল্টার' : 'Filters'}>
          <select name="category" defaultValue={selectedCategory} aria-label={bn ? 'বিভাগ' : 'Category'} className={styles.control}>
            <option value="">{bn ? 'সব বিভাগ' : 'All categories'}</option>
            {(cats || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
          <select name="district" defaultValue={selectedDistrict} aria-label={bn ? 'জেলা' : 'District'} className={styles.control}>
            <option value="">{bn ? 'সব জেলা' : 'All districts'}</option>
            {(districts || []).map((d: any) => <option key={d.id} value={d.slug}>{d.name}</option>)}
          </select>
          <button className={styles.filterBtn}>{bn ? 'ছাঁকুন' : 'Filter'}</button>
        </form>
        <section className={styles.listings} aria-label={bn ? 'বিজ্ঞাপন তালিকা' : 'Advertisements'}>
          {items.length ? (
            <div className={styles.grid}>
              {items.map((a: any) => (
                <article key={a.id} className={styles.adCard}>
                  <Link href={`/advertisements/${a.slug}`} className={styles.adLink}>
                    <div className={styles.adMedia}>
                      <ContentImage src={a.image_url} alt={`${a.business_name ? `${a.business_name}: ` : ''}${bn && a.title_bn ? a.title_bn : a.title}`} className={styles.adImage} />
                    </div>
                    <div className={styles.adBody}>
                      <span className={styles.adLabel}>{t(lang, 'sponsored')}</span>
                      <h3 className={styles.adTitle}>{bn && a.title_bn ? a.title_bn : a.title}</h3>
                      {a.description && <p className={styles.adDescription}>{a.description}</p>}
                      <p className={styles.adMeta}>
                        {a.category && <span>{a.category}</span>}
                        <span>{bn ? 'মেয়াদ' : 'Valid to'} {fmtDate(a.valid_to) || '—'}</span>
                      </p>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <p>{t(lang, 'empty')}</p>
              <Link href="/editorial-policy">
                {bn ? 'আমরা কীভাবে উৎস যাচাই করি' : 'How we verify sources'}<Icon icon={ArrowRight01Icon} size={13} />
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
