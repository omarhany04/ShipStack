'use client';

import { useEffect, useRef } from 'react';

const DURATION_MS = 1400;

/** Counts a figure such as "1,200+" up when it scrolls into view. Any other text stays as written. */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ref.current;
    const match = value.match(/^(\D*)(\d[\d,]*)(\D*)$/);
    const target = Number(match?.[2].replace(/,/g, ''));
    if (
      !element ||
      !match ||
      !(target >= 10) ||
      /^(19|20)\d\d$/.test(match[2]) ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        return;
      }
      observer.disconnect();
      const startedAt = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / DURATION_MS);
        const current = Math.round(target * (1 - (1 - progress) ** 4));
        const text = match[2].includes(',') ? current.toLocaleString('en-US') : String(current);
        element.textContent = progress === 1 ? value : `${match[1]}${text}${match[3]}`;
        if (progress < 1) {
          frame = requestAnimationFrame(step);
        }
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      element.textContent = value;
    };
  }, [value]);

  return (
    <span key={value} ref={ref} className="tabular-nums">
      {value}
    </span>
  );
}
