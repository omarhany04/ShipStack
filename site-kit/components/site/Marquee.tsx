import type { SiteSection } from '@/content/types';

export function Marquee({ section }: { section: SiteSection }) {
  const words = (section.items ?? []).map((item) => item.title);
  if (words.length === 0) {
    return null;
  }

  if (section.variant === 'row') {
    return (
      <section className={`tone-${section.tone} border-y border-line py-8`}>
        <ul className="wrap flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-center font-heading text-lg text-soft">
          {words.map((word) => (
            <li key={word}>{word}</li>
          ))}
        </ul>
      </section>
    );
  }

  const loop = Array.from({ length: Math.max(2, Math.ceil(12 / words.length)) }, () => words).flat();
  return (
    <section className={`tone-${section.tone} overflow-hidden py-6 sm:py-8`} dir="ltr">
      <p className="sr-only">{words.join(', ')}</p>
      <div aria-hidden="true" className="marquee flex w-max">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {loop.map((word, index) => (
              <span key={index} className="flex items-center font-heading text-2xl sm:text-4xl">
                <span className="px-6 sm:px-9">{word}</span>
                <span className="h-2 w-2 shrink-0 rounded-full bg-current opacity-40" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
