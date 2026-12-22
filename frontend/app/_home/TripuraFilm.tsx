'use client';

import Image from 'next/image';
import { ArrowUpRight, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import styles from '../home.module.css';

const recordingId = '35bcf3acc20d482a8df6ab67775cbb48';
const loomOrigin = 'https://www.loom.com';
const shareUrl = `${loomOrigin}/share/${recordingId}`;

export default function TripuraFilm({ bn }: { bn: boolean }) {
  const [view, setView] = useState<'poster' | 'player' | 'ended'>('poster');
  const player = useRef<HTMLIFrameElement | null>(null);
  const focusReplay = useRef(false);
  const title = bn ? 'ত্রিপুরা ঘুরে দেখুন: পরিচিতি চলচ্চিত্র' : 'Discover Tripura introduction film';

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = player.current?.contentWindow;
      if (!frame || event.origin !== loomOrigin || event.source !== frame) return;
      let message = event.data;
      if (typeof message === 'string') {
        try {
          message = JSON.parse(message);
        } catch {
          return;
        }
      }
      if (message?.context !== 'player.js') return;
      if (message.event === 'ready') {
        frame.postMessage(JSON.stringify({
          context: 'player.js', version: '0.0.11', method: 'addEventListener', value: 'ended', listener: 'tripura-ended',
        }), loomOrigin);
      }
      if (message.event === 'ended') {
        focusReplay.current = document.activeElement === player.current;
        setView('ended');
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className={styles.film} id="tripura-film" data-view={view}>
      {view === 'player' && (
        <iframe
          className={styles.filmFrame}
          src={`${loomOrigin}/embed/${recordingId}?autoplay=1`}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          ref={frame => {
            player.current = frame;
            frame?.focus();
          }}
        />
      )}
      {view === 'poster' && (
        <a
          href={shareUrl}
          className={styles.filmFrame}
          aria-label={bn ? 'ত্রিপুরার ২৮ সেকেন্ডের চলচ্চিত্র দেখুন' : 'Play the 28-second Tripura film'}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            setView('player');
          }}
        >
          <Image
            src="/tourism-photos/tripura-film-cover.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 1536px) 850px, (min-width: 1024px) 57vw, 95vw"
          />
          <span className={styles.filmPlay}><Play size={22} fill="currentColor" aria-hidden /></span>
          <span className={styles.filmDuration} aria-hidden>0:28</span>
        </a>
      )}
      {view === 'ended' && (
        <div className={`${styles.filmFrame} ${styles.filmEnd}`}>
          <Image
            src="/tourism-photos/tripura-film-cover.jpg"
            alt=""
            fill
            sizes="(min-width: 1536px) 850px, (min-width: 1024px) 57vw, 95vw"
          />
          <div className={styles.filmEndActions}>
            <a href={shareUrl} target="_blank" rel="noopener" className={`btn ${styles.discoverLink}`}>
              {bn ? 'ত্রিপুরা ইনডেক্সকে উত্তর দিন' : 'Reply to Tripura Index'}<ArrowUpRight size={15} aria-hidden />
            </a>
            <button
              type="button"
              onClick={() => setView('player')}
              ref={button => { if (focusReplay.current) button?.focus(); }}
            >
              <RotateCcw size={15} aria-hidden />{bn ? 'আবার দেখুন' : 'Watch again'}
            </button>
          </div>
        </div>
      )}
      {view === 'player' && (
        <a className={styles.filmFallback} href={shareUrl} target="_blank" rel="noopener">
          {bn ? 'Loom-এ দেখুন' : 'Watch on Loom'}
        </a>
      )}
    </div>
  );
}
