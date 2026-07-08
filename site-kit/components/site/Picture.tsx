'use client';

import { useEffect, useRef, useState } from 'react';
import type { SiteImage } from '@/content/types';

const WIDTHS = [480, 800, 1200, 1800];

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
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Covers images that failed before React attached the error handler.
    const element = ref.current;
    setFailed(Boolean(element?.complete && element.naturalWidth === 0));
  }, [image?.src]);

  if (!image?.src || failed) {
    return <div role="img" aria-label={image?.alt ?? ''} className={`picture-fallback ${className}`} />;
  }

  return (
    <img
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
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
