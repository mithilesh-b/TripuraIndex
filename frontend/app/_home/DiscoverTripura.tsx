import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import { featuredPlaces } from "@/lib/tripura-tourism";
import EventSpotlight from "./EventSpotlight";
import { LiveStripSkeleton } from "./HomeSkeletons";
import Icon from "@/components/Icon";
import TripuraFilm from "./TripuraFilm";
import styles from "../home.module.css";

const filmPlaces = featuredPlaces.filter((place) =>
  ["ujjayanta-palace", "tripura-sundari"].includes(place.slug),
);

export default function DiscoverTripura({ bn }: { bn: boolean }) {
  const tourism = bn ? "/tourism?lang=bn" : "/tourism";

  return (
    <section
      className={styles.discover}
      aria-labelledby="discover-tripura-title"
    >
      <div className={styles.discoverTop}>
        <span className={styles.heroKicker}>
          {bn ? "পর্যটন ও ঐতিহ্য" : "Travel & heritage"}
        </span>
        <span className={styles.heroMeta}>
          {bn ? "ত্রিপুরা ইনডেক্স চলচ্চিত্র" : "A Tripura Index film"}
        </span>
      </div>
      <div className={styles.discoverGrid}>
        <div className={styles.discoverCopy}>
          <h1 id="discover-tripura-title">
            {bn ? "ত্রিপুরা ঘুরে দেখুন" : "Discover Tripura"}
          </h1>
          <p className={styles.discoverIntro}>
            {bn
              ? "রাজপ্রাসাদের গম্বুজ থেকে উৎসবের আলো, ত্রিপুরাকে চিনুন তার দর্শনীয় স্থান ও ঐতিহ্যের মধ্য দিয়ে।"
              : "From palace domes to festival lights, see Tripura through the landmarks and traditions that shape it."}
          </p>
          <Link href={tourism} className={styles.discoverLink}>
            {bn ? "দর্শনীয় স্থান দেখুন" : "Explore places to visit"}
            <Icon icon={ArrowRight01Icon} size={16} />
          </Link>
        </div>
        <TripuraFilm bn={bn} />
        <div className={styles.filmPlaces}>
          <h2>{bn ? "চলচ্চিত্রে দেখানো স্থান" : "Places in the film"}</h2>
          <ul>
            {filmPlaces.map((place, index) => (
              <li key={place.slug}>
                <Link
                  href={`${tourism}#${place.slug}`}
                  className={styles.filmPlace}
                >
                  <span className={styles.placeIndex} aria-hidden>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Image src={place.photo.src} alt="" width={44} height={32} />
                  <span className={styles.placeText}>
                    <strong>{bn ? place.titleBn : place.title}</strong>
                    <small>
                      {(bn ? place.areaBn : place.area).split(",")[0]}
                    </small>
                  </span>
                  <Icon icon={ArrowUpRight01Icon} size={15} />
                </Link>
              </li>
            ))}
          </ul>
          <p className={styles.filmCredits}>
            {bn ? "ছবি" : "Photos"}
            {" · "}
            {filmPlaces.map((place, index) => (
              <span key={place.slug}>
                {index > 0 && ", "}
                <a href={place.photo.source}>{place.photo.author}</a>
              </span>
            ))}
            {" · "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0">
              CC BY-SA 4.0
            </a>
          </p>
        </div>
      </div>
      <Suspense fallback={<LiveStripSkeleton bn={bn} />}>
        <EventSpotlight bn={bn} />
      </Suspense>
    </section>
  );
}
