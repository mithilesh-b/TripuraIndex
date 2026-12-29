"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import NewsPhoto from "@/components/NewsPhoto";
import { Byline, titleFor, type Story } from "./shared";
import styles from "../home.module.css";

export default function LeadCarousel({
  stories,
  lang,
}: {
  stories: Story[];
  lang: "en" | "bn";
}) {
  const bn = lang === "bn";
  const slides = stories.slice(0, 3);
  const autoplay = useRef(
    Autoplay({ delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true }),
  );
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: slides.length > 1, align: "start", skipSnaps: false },
    slides.length > 1 ? [autoplay.current] : [],
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);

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

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  if (!slides.length) return null;

  const scrollable = slides.length > 1 && scrollSnaps.length > 1;

  return (
    <section
      className={`${styles.panel} ${styles.leadCarousel}`}
      aria-roledescription="carousel"
      aria-label={bn ? "প্রধান খবর" : "Lead stories"}
    >
      <div className={styles.leadViewport} ref={emblaRef}>
        <div className={styles.leadTrack}>
          {slides.map((story, index) => {
            const summary =
              bn && story.summary_bn ? story.summary_bn : story.summary;
            return (
              <article
                key={story.id}
                className={`${styles.leadSlide} ${styles.leadPanel}`}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} / ${slides.length}`}
              >
                <div className={styles.leadMedia}>
                  <NewsPhoto
                    story={story}
                    lang={lang}
                    priority={index === 0}
                    allowIllustrative
                    fallbackIllustrative
                  />
                </div>
                <div className={styles.leadCopy}>
                  <span className={styles.leadKicker}>
                    {bn ? "প্রধান খবর" : "The lead story"}
                  </span>
                  <Link href={`/news/${story.slug}`}>
                    <h2 className={styles.headline}>
                      {titleFor(story, lang)}
                    </h2>
                  </Link>
                  {summary && <p className={styles.leadSummary}>{summary}</p>}
                  <div className={styles.leadByline}>
                    <Byline story={story} lang={lang} lead />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {scrollable && (
        <div className={styles.leadControls}>
          <div
            className={styles.leadDots}
            role="group"
            aria-label={
              bn ? "প্রধান খবর নির্বাচন" : "Choose a lead story"
            }
          >
            {scrollSnaps.map((_, index) => (
              <button
                key={index}
                type="button"
                className={`${styles.leadDot} ${selectedIndex === index ? styles.leadDotActive : ""}`}
                onClick={() => emblaApi?.scrollTo(index)}
                aria-label={
                  bn ? `প্রধান খবর ${index + 1}` : `Lead story ${index + 1}`
                }
                aria-current={selectedIndex === index ? "true" : undefined}
              />
            ))}
          </div>
          <div className={styles.leadNav}>
            <button
              type="button"
              className={styles.leadNavBtn}
              onClick={scrollPrev}
              aria-label={bn ? "আগের খবর" : "Previous lead story"}
            >
              <ChevronLeft size={16} aria-hidden />
            </button>
            <button
              type="button"
              className={styles.leadNavBtn}
              onClick={scrollNext}
              aria-label={bn ? "পরের খবর" : "Next lead story"}
            >
              <ChevronRight size={16} aria-hidden />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
