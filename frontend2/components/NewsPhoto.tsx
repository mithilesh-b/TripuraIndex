'use client';

import { useState } from 'react';
import Link from 'next/link';
import ContentImage from './ContentImage';
import { getFallbackNewsPhoto, getNewsPhoto } from '@/lib/news-photos';
import styles from './news-photo.module.css';
import { ImageOff } from 'lucide-react';

type StoryPhoto = {
  slug?: string;
  category?: string;
  title?: string;
  title_bn?: string;
  has_stored_image?: boolean;
  image_url?: string;
  image_credit?: string;
  image_source?: string;
  image_alt_text?: string;
  image_status?: string;
  publisher?: string;
  source_url?: string;
};

type Props = {
  story: StoryPhoto;
  lang?: 'en' | 'bn';
  priority?: boolean;
  compact?: boolean;
  className?: string;
  allowIllustrative?: boolean;
  fallbackIllustrative?: boolean;
  linked?: boolean;
};

export default function NewsPhoto({
  story,
  lang = 'en',
  priority = false,
  compact = false,
  className = '',
  allowIllustrative = true,
  fallbackIllustrative = false,
  linked = true,
}: Props) {
  const publisherSrc = story.has_stored_image && story.slug
    ? `/api/news-image/${encodeURIComponent(story.slug)}`
    : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasPublisher = Boolean(publisherSrc && failedSrc !== publisherSrc);
  if (hasPublisher && publisherSrc) {
    const src = publisherSrc;
    const credit = story.image_credit || story.publisher;
    const alt = story.image_alt_text || story.title || '';
    const label = lang === 'bn' ? 'প্রকাশকের ছবি' : 'Publisher photo';
    const picture = (
      <ContentImage
        key={src}
        src={src}
        alt={alt}
        priority={priority}
        className={styles.image}
        onError={() => setFailedSrc(src)}
      />
    );
    return (
      <figure
        className={`${styles.figure} ${compact ? styles.compact : ''} ${className}`}
        data-photo-id="publisher"
        data-publisher-photo="true"
      >
        <div className={styles.frame}>
          {linked && story.slug ? (
            <Link href={`/news/${story.slug}`} className={styles.imageLink} aria-label={story.title}>
              {picture}
            </Link>
          ) : picture}
          <span className={styles.label}>{label}</span>
        </div>
        <figcaption className={styles.caption}>
          {credit || (lang === 'bn' ? 'মূল প্রকাশক' : 'Original publisher')}
          {story.source_url ? (
            <>
              {' · '}
              <a href={story.source_url} target="_blank" rel="noopener">
                {lang === 'bn' ? 'মূল প্রতিবেদন' : 'Original report'}
              </a>
            </>
          ) : null}
        </figcaption>
      </figure>
    );
  }
  if (!allowIllustrative) return null;
  const photo = getNewsPhoto(story) || (fallbackIllustrative ? getFallbackNewsPhoto() : undefined);
  if (!photo) {
    return (
      <div
        className={`${styles.figure} ${compact ? styles.compact : ''} ${className}`}
        data-photo-unavailable="true"
      >
        <div className={`${styles.frame} ${styles.unavailable}`}>
          <ImageOff size={compact ? 22 : 36} aria-hidden />
          <span>{lang === 'bn' ? 'যাচাইকৃত ছবি নেই' : 'Verified photo unavailable'}</span>
        </div>
      </div>
    );
  }
  const label = lang === 'bn' ? 'প্রতীকী ছবি' : 'Illustrative photo';
  const picture = (
    <ContentImage
      key={photo.id}
      src={compact ? photo.thumbnailSrc : photo.src}
      srcSet={`${photo.thumbnailSrc} ${photo.thumbnailWidth}w, ${photo.src} ${photo.width}w`}
      sizes={compact ? '80px' : '(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw'}
      alt={`${label}: ${photo.description}`}
      priority={priority}
      className={styles.image}
    />
  );
  return (
    <figure
      className={`${styles.figure} ${compact ? styles.compact : ''} ${className}`}
      data-photo-id={photo.id}
    >
      <div className={styles.frame}>
        {linked && story.slug ? (
          <Link href={`/news/${story.slug}`} className={styles.imageLink} aria-label={story.title}>
            {picture}
          </Link>
        ) : picture}
        <span className={styles.label}>{label}</span>
      </div>
      <figcaption className={styles.caption}>
        <Link
          href={`/photo-credits#${photo.id}`}
          title={`${photo.description} · ${photo.author} · ${photo.license} · ${photo.changes}`}
        >
          {photo.author} · {photo.license}
        </Link>
      </figcaption>
    </figure>
  );
}
