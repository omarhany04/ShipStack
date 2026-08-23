'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * Fades content in once it scrolls into view. Content is only hidden after this component mounts
 * below the fold, so the page stays readable without JavaScript.
 */
export function Reveal({
  children,
  className = '',
  delay = 0,
  kind = 'content',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** Pictures can be uncovered instead of faded in, depending on the design direction. */
  kind?: 'content' | 'picture';
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      element.getBoundingClientRect().top < window.innerHeight
    ) {
      return;
    }

    element.classList.add('reveal-pending');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.classList.remove('reveal-pending');
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${kind === 'picture' ? 'reveal-picture' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
