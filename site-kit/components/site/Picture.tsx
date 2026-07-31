'use client';

import { useEffect, useRef, useState } from 'react';
import type { SiteImage } from '@/content/types';

const WIDTHS = [480, 800, 1200, 1800];
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1500;

function isUnsplash(src: string) {
  return src.startsWith('https://images.unsplash.com/');
}

function withWidth(src: string, width: number) {
  const url = new URL(src);
  url.searchParams.set('w', String(width));
  return url.toString();
}

interface PictureProps {
  image?: SiteImage;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

/** Responsive image that degrades to a calm surface when the source cannot be loaded. */
export function Picture({ image, className = '', sizes = '100vw', priority = false }: PictureProps) {
  const [attempt, setAttempt] = useState(0);
  const failed = attempt > MAX_RETRIES;
  const ref = useRef<HTMLImageElement>(null);

  const retryTimer = useRef<ReturnType<typeof setTimeout>>();

  // One dropped request should not leave an empty space, so the image is requested again first.
  const handleError = () => {
    clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => setAttempt((current) => current + 1), RETRY_DELAY_MS);
  };

  useEffect(() => {
    setAttempt(0);
    return () => clearTimeout(retryTimer.current);
  }, [image?.src]);

  useEffect(() => {
    // Covers images that failed before React attached the error handler.
    const element = ref.current;
    if (element?.currentSrc && element.complete && element.naturalWidth === 0) {
      handleError();
    }
  }, [image?.src, attempt]);

  if (!image?.src || failed) {
    return <div role="img" aria-label={image?.alt ?? ''} className={`picture-fallback ${className}`} />;
  }

  return (
    <img
      key={attempt}
      ref={ref}
      src={isUnsplash(image.src) ? withWidth(image.src, 1200) : image.src}
      srcSet={
        isUnsplash(image.src)
          ? WIDTHS.map((width) => `${withWidth(image.src, width)} ${width}w`).join(', ')
          : undefined
      }
      sizes={sizes}
      alt={image.alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={handleError}
      className={`object-cover ${className}`}
    />
  );
}
