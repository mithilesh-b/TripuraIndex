import Link from 'next/link';
import ContentImage from './ContentImage';
import { getNewsPhoto } from '@/lib/news-photos';
import styles from './news-photo.module.css';
import {ImageOff} from 'lucide-react';

type Props = { story: {slug?: string; category?: string; title?: string; title_bn?: string}; lang?: 'en'|'bn'; priority?: boolean; compact?: boolean; className?: string };
export default function NewsPhoto({story,lang='en',priority=false,compact=false,className=''}:Props) {
  const photo=getNewsPhoto(story);
  if(!photo) return <div className={`${styles.figure} ${compact?styles.compact:''} ${className}`} data-photo-unavailable="true"><div className={`${styles.frame} ${styles.unavailable}`}><ImageOff size={compact?22:36} aria-hidden/><span>{lang==='bn'?'যাচাইকৃত ছবি নেই':'Verified photo unavailable'}</span></div></div>;
  const label=lang==='bn'?'প্রতীকী ছবি':'Illustrative photo';
  const picture=<ContentImage key={photo.id} src={compact?photo.thumbnailSrc:photo.src} srcSet={`${photo.thumbnailSrc} ${photo.thumbnailWidth}w, ${photo.src} ${photo.width}w`} sizes={compact?'80px':'(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw'} alt={`${label}: ${photo.description}`} priority={priority} className={styles.image} />;
  return <figure className={`${styles.figure} ${compact?styles.compact:''} ${className}`} data-photo-id={photo.id}>
    <div className={styles.frame}>
      {story.slug?<Link href={`/news/${story.slug}`} className={styles.imageLink} aria-label={story.title}>{picture}</Link>:picture}
      <span className={styles.label}>{label}</span>
    </div>
    <figcaption className={styles.caption}><Link href={`/photo-credits#${photo.id}`} title={`${photo.description} · ${photo.author} · ${photo.license} · ${photo.changes}`}>{photo.author} · {photo.license}</Link></figcaption>
  </figure>;
}
