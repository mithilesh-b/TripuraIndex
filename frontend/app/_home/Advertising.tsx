"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import ContentImage from "@/components/ContentImage";
import type { Item, SectionProps } from "./shared";
import styles from "../home.module.css";

const planTiers: Record<string, { en: string; bn: string }> = {
  standard: { en: "Standard", bn: "স্ট্যান্ডার্ড" },
  featured: { en: "Featured", bn: "ফিচার্ড" },
  premium: { en: "Premium", bn: "প্রিমিয়াম" },
};

function badgeFor(plan: string | undefined, bn: boolean) {
  const key = (plan || "").toLowerCase();
  if (!key || key === "free") return bn ? "স্পনসরড" : "Sponsored";
  const tier = planTiers[key];
  return `${bn ? "পেইড স্পনসর" : "Paid sponsor"}${tier ? ` · ${tier[bn ? "bn" : "en"]}` : ""}`;
}

function SponsorCard({ ad, bn }: { ad: any; bn: boolean }) {
  const title = bn && ad.title_bn ? ad.title_bn : ad.title;
  const badge = badgeFor(ad.plan, bn);
  return (
    <article className={styles.sponsorCard}>
      <Link href={`/advertisements/${ad.slug}`} className={styles.sponsorLink}>
        {ad.image_url && (
          <div className={styles.sponsorMedia}>
            <ContentImage
              src={ad.image_url}
              alt={`${ad.business_name ? `${ad.business_name}: ` : ""}${title}`}
              className={styles.sponsorImage}
            />
            <span className={styles.sponsorBadge}>
              <BadgeCheck size={12} aria-hidden />
              {badge}
            </span>
          </div>
        )}
        <div className={styles.sponsorBody}>
          {!ad.image_url && (
            <span
              className={`${styles.sponsorBadge} ${styles.sponsorBadgeInline}`}
            >
              <BadgeCheck size={12} aria-hidden />
              {badge}
            </span>
          )}
          {ad.business_name && (
            <p className={styles.sponsorBusiness}>{ad.business_name}</p>
          )}
          <h3 className={styles.sponsorTitle}>{title}</h3>
          {ad.description && (
            <p className={styles.sponsorDesc}>{ad.description}</p>
          )}
          <div className={styles.sponsorFoot}>
            <span>
              {ad.category || (bn ? "স্থানীয় প্রতিষ্ঠান" : "Local business")}
            </span>
            <span className={styles.sponsorMore}>
              {bn ? "বিস্তারিত দেখুন" : "View details"}{" "}
              <ArrowRight size={13} aria-hidden />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

export default function Advertising({ items, lang }: SectionProps<Item>) {
  const bn = lang === "bn";
  const sponsors = items.slice(0, 6);
  const autoplay = useRef(
    Autoplay({ delay: 4500, stopOnInteraction: false, stopOnMouseEnter: true }),
  );
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, align: "start", skipSnaps: false },
    sponsors.length > 1 ? [autoplay.current] : [],
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const update = () => {
      setScrollSnaps(emblaApi.scrollSnapList());
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };
    update();
    emblaApi.on("select", update).on("reInit", update);
    return () => {
      emblaApi.off("select", update).off("reInit", update);
    };
  }, [emblaApi]);

  useEffect(() => {
    onSelect();
  }, [onSelect]);

  if (!sponsors.length) return null;

  const scrollable = sponsors.length > 1 && scrollSnaps.length > 1;

  return (
    <section
      aria-labelledby="home-sponsors-title"
      aria-roledescription="carousel"
      aria-label={bn ? "আমাদের স্পনসর" : "Our sponsors"}
      className={styles.sponsors}
    >
      <header className={styles.sponsorsHead}>
        <div className={styles.sponsorsHeadCopy}>
          <p className={styles.sponsorsEyebrow}>
            {bn ? "স্পনসর ও সহযোগী" : "Sponsors & partners"}
          </p>
          <h2 id="home-sponsors-title" className={styles.sponsorsTitle}>
            {bn ? "আমাদের স্পনসর" : "Our sponsors"}
          </h2>
          <p className={styles.sponsorsSubtitle}>
            {bn
              ? "পেইড হোমপেজ প্লেসমেন্টের মাধ্যমে ত্রিপুরা ইনডেক্সকে সহযোগিতা করা স্থানীয় প্রতিষ্ঠান।"
              : "Local businesses supporting Tripura Index through paid homepage placements."}
          </p>
        </div>
        <div className={styles.sponsorsActions}>
          <Link href="/advertise" className={styles.sponsorsCta}>
            {bn ? "স্পনসর হোন" : "Become a sponsor"}{" "}
            <ArrowRight size={15} aria-hidden />
          </Link>
          {scrollable && (
            <div className={styles.sponsorNav}>
              <button
                type="button"
                className={styles.sponsorNavBtn}
                onClick={() => emblaApi?.scrollPrev()}
                aria-label={bn ? "আগের স্পনসর" : "Previous sponsor"}
              >
                <ChevronLeft size={17} aria-hidden />
              </button>
              <button
                type="button"
                className={styles.sponsorNavBtn}
                onClick={() => emblaApi?.scrollNext()}
                aria-label={bn ? "পরের স্পনসর" : "Next sponsor"}
              >
                <ChevronRight size={17} aria-hidden />
              </button>
            </div>
          )}
        </div>
      </header>

      <div className={styles.sponsorViewport} ref={emblaRef}>
        <div className={styles.sponsorTrack}>
          {sponsors.map((ad, index) => (
            <div
              key={ad.id}
              className={styles.sponsorSlide}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} / ${sponsors.length}`}
            >
              <SponsorCard ad={ad} bn={bn} />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.sponsorsFooter}>
        {scrollable && (
          <div
            className={styles.sponsorDots}
            role="group"
            aria-label={
              bn ? "স্পনসর স্লাইড নির্বাচন" : "Choose a sponsor slide"
            }
          >
            {scrollSnaps.map((_, index) => (
              <button
                key={index}
                type="button"
                className={`${styles.sponsorDot} ${selectedIndex === index ? styles.sponsorDotActive : ""}`}
                onClick={() => emblaApi?.scrollTo(index)}
                aria-label={bn ? `স্পনসর ${index + 1}` : `Sponsor ${index + 1}`}
                aria-current={selectedIndex === index ? "true" : undefined}
              />
            ))}
          </div>
        )}
        <p className={styles.sponsorsNote}>
          {bn
            ? "স্পনসরশিপ একটি পেইড বিজ্ঞাপন এবং স্পষ্টভাবে চিহ্নিত। এটি সম্পাদকীয় মতামত নয়; প্রকাশের আগে প্রতিটি স্পনসর যাচাই করা হয়।"
            : "Sponsorships are paid placements, clearly labelled as sponsored, and do not imply editorial endorsement. Every sponsor is reviewed before publishing."}
        </p>
      </div>
    </section>
  );
}
