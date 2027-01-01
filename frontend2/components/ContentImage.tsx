'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './skeleton.module.css';

type Props = {
  src?: string;
  alt?: string;
  className: string;
  priority?: boolean;
  srcSet?: string;
  sizes?: string;
  onError?: () => void;
};

export default function ContentImage({ src, alt = '', className, priority = false, srcSet, sizes, onError }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string>();
  const [loadedSrc, setLoadedSrc] = useState<string>();

  useEffect(() => {
    // A publisher's image can fail before React attaches the error listener.
    if (image.current?.complete) {
      if (image.current.naturalWidth) setLoadedSrc(src);
      else { setFailedSrc(src); onError?.(); }
    }
    // Only a source change should re-run the initial load check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  if (!src || failedSrc === src) return null;
  return (
    <img ref={image} src={src} srcSet={srcSet} sizes={sizes} alt={alt} loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={`rounded-md bg-slate-100 dark:bg-slate-800 ${loadedSrc !== src ? styles.imagePending : ''} ${className}`}
      onLoad={() => setLoadedSrc(src)}
      onError={() => { setFailedSrc(src); onError?.(); }} />
  );
}
