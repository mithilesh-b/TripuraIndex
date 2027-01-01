'use client';

import Image from 'next/image';
import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import PlayIcon from '@hugeicons/core-free-icons/PlayIcon';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import styles from '../home.module.css';

const YOUTUBE_ID = '4pRPDK-AUtE';
const WATCH_URL = `https://www.youtube.com/watch?v=${YOUTUBE_ID}`;
const EMBED_URL = `https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}?autoplay=1&rel=0`;

export default function TripuraFilm({ bn }: { bn: boolean }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, [open]);

  function closeDialog() {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  }

  return (
    <div className={styles.film} id="tripura-film" data-view={open ? 'player' : 'poster'}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.filmFrame}
        aria-label={bn ? '২৮ সেকেন্ডের ত্রিপুরা চলচ্চিত্র চালান' : 'Play the 28-second Tripura film'}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Image
          src="/tourism-photos/tripura-film-cover.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1536px) 850px, (min-width: 1024px) 57vw, 95vw"
        />
        <span className={styles.filmPlay}><Icon icon={PlayIcon} size={22} filled strokeWidth={1.2} /></span>
        <span className={styles.filmDuration} aria-hidden>0:28</span>
      </button>
      {open && (
        <dialog
          ref={dialogRef}
          className={styles.filmDialog}
          aria-labelledby="film-dialog-title"
          onCancel={event => {
            event.preventDefault();
            closeDialog();
          }}
          onClick={event => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <div className={styles.filmDialogHead}>
            <h2 id="film-dialog-title" className={styles.filmDialogTitle}>
              {bn ? 'ত্রিপুরা: ২৮ সেকেন্ডের চলচ্চিত্র' : 'Discover Tripura — the film'}
            </h2>
            <button type="button" className={styles.filmDialogClose} onClick={closeDialog} aria-label={bn ? 'ভিডিও বন্ধ করুন' : 'Close video'}>
              <Icon icon={Cancel01Icon} size={18} />
            </button>
          </div>
          <div className={styles.filmDialogVideo}>
            <iframe
              src={EMBED_URL}
              title={bn ? 'ত্রিপুরা পরিচিতি চলচ্চিত্র' : 'Discover Tripura introduction film'}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <div className={styles.filmDialogFoot}>
            <span>{bn ? 'ত্রিপুরা ইনডেক্স চলচ্চিত্র · ০:২৮' : 'A Tripura Index film · 0:28'}</span>
            <a href={WATCH_URL} target="_blank" rel="noopener">
              {bn ? 'ইউটিউবে দেখুন' : 'Open on YouTube'}
              <Icon icon={ArrowUpRight01Icon} size={13} />
            </a>
          </div>
        </dialog>
      )}
    </div>
  );
}
