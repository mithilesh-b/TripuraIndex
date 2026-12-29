'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Megaphone } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import type { Item } from './shared';
import styles from '../home.module.css';

export type BannerAdItem = Item & {
  title_bn?: string;
  description?: string;
  business_name?: string;
  offer?: string;
  category?: string;
  plan?: string;
};

export default function BannerAd({
  items,
  lang,
}: {
  items: BannerAdItem[];
  lang: Lang;
}) {
  const bn = lang === 'bn';
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (!count) return null;
  const ad = items[index % count];
  const title = bn && ad.title_bn ? ad.title_bn : ad.title;
  const meta = [ad.offer, ad.category].filter(Boolean).join(' · ')
    || ad.business_name
    || (bn ? 'স্পনসরড' : 'Sponsored');

  return (
    <section
      className={styles.bannerAd}
      aria-labelledby="home-banner-ad-title"
      aria-label={bn ? 'স্পনসরড বিজ্ঞাপন' : 'Sponsored advertisement'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Link href={`/advertisements/${ad.slug}`} className={styles.bannerLink}>
        <div className={styles.bannerCopy}>
          <span className={`${styles.sponsorBadge} ${styles.sponsorBadgeInline}`}>
            <Megaphone size={12} aria-hidden="true" />
            {bn ? 'স্পনসরড' : 'Sponsored'}
          </span>
          <h2 id="home-banner-ad-title" className={styles.bannerTitle}>
            {title}
          </h2>
          <p className={styles.bannerMeta}>{meta}</p>
        </div>
        <span className={styles.bannerIcon} aria-hidden="true">
          <Megaphone size={24} strokeWidth={1.7} />
        </span>
      </Link>
      {count > 1 && (
        <div
          className={`${styles.sponsorDots} ${styles.bannerDots}`}
          role="group"
          aria-label={bn ? 'স্পনসর নির্বাচন' : 'Choose a sponsor'}
        >
          {items.map((item, dotIndex) => (
            <button
              key={item.id || item.slug}
              type="button"
              className={`${styles.sponsorDot} ${dotIndex === index % count ? styles.sponsorDotActive : ''}`}
              aria-label={bn ? `বিজ্ঞাপন ${dotIndex + 1}` : `Advertisement ${dotIndex + 1}`}
              aria-current={dotIndex === index % count ? 'true' : undefined}
              onClick={() => setIndex(dotIndex)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
