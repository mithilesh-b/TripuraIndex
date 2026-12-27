import Link from "next/link";
import { Suspense } from "react";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import EventSpotlight from "./EventSpotlight";
import { LiveStripSkeleton, WeatherInfoSkeleton } from "./HomeSkeletons";
import Icon from "@/components/Icon";
import TripuraFilm from "./TripuraFilm";
import TripuraWeather from "./TripuraWeather";
import styles from "../home.module.css";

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
        <Suspense fallback={<WeatherInfoSkeleton bn={bn} />}>
          <TripuraWeather bn={bn} />
        </Suspense>
        <TripuraFilm bn={bn} />
      </div>
      {/* <Suspense fallback={<LiveStripSkeleton bn={bn} />}>
        <EventSpotlight bn={bn} />
      </Suspense> */}
    </section>
  );
}
