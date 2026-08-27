import type { SectionItem, SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { SectionHeading, SectionShell } from './Section';

function Person({ item }: { item: SectionItem }) {
  return (
    <figcaption className="flex items-center gap-4">
      {item.image ? <Picture image={item.image} sizes="3rem" className="h-12 w-12 shrink-0 rounded-full" /> : null}
      <span>
        <span className="block font-semibold">{item.title}</span>
        {item.tag ? <span className="block text-sm text-soft">{item.tag}</span> : null}
      </span>
    </figcaption>
  );
}

export function Testimonials({ section }: { section: SiteSection }) {
  const items = section.items ?? [];
  if (items.length === 0) {
    return null;
  }

  if (section.variant === 'spotlight' || items.length === 1) {
    const [lead, ...rest] = items;
    return (
      <SectionShell section={section}>
        <Reveal>
          <figure>
            <blockquote className="heading-2 max-w-5xl text-balance">{lead.text}</blockquote>
            <div className="mt-10">
              <Person item={lead} />
            </div>
          </figure>
        </Reveal>
        {rest.length > 0 ? (
          <div className="mt-16 grid gap-10 border-t border-line pt-10 sm:grid-cols-2">
            {rest.slice(0, 2).map((item) => (
              <figure key={item.title}>
                <blockquote className="lead">{item.text}</blockquote>
                <div className="mt-6">
                  <Person item={item} />
                </div>
              </figure>
            ))}
          </div>
        ) : null}
      </SectionShell>
    );
  }

  if (section.variant === 'rail') {
    return (
      <SectionShell section={section} bleed>
        <div className="wrap">
          <SectionHeading section={section} />
        </div>
        <div className="rail mt-12 flex snap-x gap-4 overflow-x-auto pb-4 sm:gap-6" tabIndex={0} role="region" aria-label={section.title ?? 'Testimonials'}>
          {items.map((item) => (
            <figure key={item.title} className="card flex w-[82vw] shrink-0 snap-start flex-col justify-between gap-10 p-8 sm:w-[28rem]">
              <blockquote className="text-xl leading-relaxed">{item.text}</blockquote>
              <Person item={item} />
            </figure>
          ))}
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="center" />
      <div className="mt-12 gap-5 sm:columns-2 lg:columns-3">
        {items.map((item) => (
          <Reveal key={item.title} className="mb-5 break-inside-avoid">
            <figure className="card card-hover p-7">
              <blockquote className="mb-7 leading-relaxed">{item.text}</blockquote>
              <Person item={item} />
            </figure>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}
