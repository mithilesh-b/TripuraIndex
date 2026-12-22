import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Suspense } from 'react';
import { featuredPlaces } from '@/lib/tripura-tourism';
import EventSpotlight from './EventSpotlight';
import TripuraFilm from './TripuraFilm';
import styles from '../home.module.css';

const filmPlaces = featuredPlaces.filter(place => ['ujjayanta-palace', 'tripura-sundari'].includes(place.slug));

export default function DiscoverTripura({ bn }: { bn: boolean }) {
  const tourism = bn ? '/tourism?lang=bn' : '/tourism';

  return (
    <section className={`${styles.panel} ${styles.discover}`} aria-labelledby="discover-tripura-title">
      <div className={styles.discoverGrid}>
        <div className={styles.discoverCopy}>
          <h1 id="discover-tripura-title">{bn ? 'ত্রিপুরা ঘুরে দেখুন' : 'Discover Tripura'}</h1>
          <p className={styles.discoverIntro}>
            {bn ? 'রাজপ্রাসাদের গম্বুজ থেকে উৎসবের আলো, ত্রিপুরাকে চিনুন তার দর্শনীয় স্থান ও ঐতিহ্যের মধ্য দিয়ে।'
              : 'From palace domes to festival lights, see Tripura through the landmarks and traditions that shape it.'}
          </p>
          <div className={styles.filmPlaces}>
            <h2>{bn ? 'চলচ্চিত্রে দেখানো স্থান' : 'Places in the film'}</h2>
            <ul>
              {filmPlaces.map(place => (
                <li key={place.slug}>
                  <Link href={`${tourism}#${place.slug}`} className={styles.filmPlace}>
                    <Image src={place.photo.src} alt="" width={48} height={52} />
                    <span>
                      <strong>{bn ? place.titleBn : place.title}</strong>
                      <small>{(bn ? place.areaBn : place.area).split(',')[0]}</small>
                    </span>
                    <ArrowUpRight size={13} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <p className={styles.filmCredits}>
              {bn ? 'ছবি' : 'Photos'}{' · '}
              {filmPlaces.map((place, index) => (
                <span key={place.slug}>{index > 0 && ', '}<a href={place.photo.source}>{place.photo.author}</a></span>
              ))}
              {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0">CC BY-SA 4.0</a>
            </p>
          </div>
          <Link href={tourism} className={`btn btn-teal ${styles.discoverLink}`}>
            {bn ? 'দর্শনীয় স্থান দেখুন' : 'Explore places to visit'}<ArrowRight size={15} aria-hidden />
          </Link>
        </div>
        <TripuraFilm bn={bn} />
      </div>
      <Suspense fallback={null}><EventSpotlight bn={bn} /></Suspense>
    </section>
  );
}
