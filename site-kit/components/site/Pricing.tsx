import type { SectionItem, SiteSection } from '@/content/types';
import { Icon } from './Icon';
import { Reveal } from './Reveal';
import { ActionLink, SectionHeading, SectionShell } from './Section';

function Points({ item }: { item: SectionItem }) {
  return (
    <ul className="space-y-3">
      {(item.points ?? []).map((point) => (
        <li key={point} className="flex gap-3">
          <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink" />
          <span>{point}</span>
        </li>
      ))}
    </ul>
  );
}

export function Pricing({ section }: { section: SiteSection }) {
  const items = (section.items ?? []).slice(0, 4);
  const featuredIndex = items.findIndex((item) => item.featured);
  const cta = section.cta;

  if (section.variant === 'table') {
    return (
      <SectionShell section={section}>
        <SectionHeading section={section} align="split" />
        <div className="mt-12 divide-y divide-line border-y border-line">
          {items.map((item) => (
            <Reveal key={item.title} className="grid gap-6 py-9 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-4">
                <h3 className="heading-3 text-2xl">{item.title}</h3>
                <p className="mt-2 text-soft">{item.text}</p>
              </div>
              <div className="lg:col-span-5">
                <Points item={item} />
              </div>
              <div className="flex items-center justify-between gap-5 lg:col-span-3 lg:flex-col lg:items-end">
                <p className="stat-value text-3xl">{item.value}</p>
                {cta ? <ActionLink link={{ href: cta.href, label: item.tag || cta.label }} kind={item.featured ? 'primary' : 'outline'} /> : null}
              </div>
            </Reveal>
          ))}
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="center" />
      <div className={`mx-auto mt-14 grid gap-5 ${items.length === 2 ? 'max-w-4xl md:grid-cols-2' : items.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {items.map((item, index) => (
          <Reveal key={item.title} delay={index * 70}>
            <article className={`card card-hover flex h-full flex-col p-8 ${index === featuredIndex ? (section.tone === 'inverse' ? 'tone-accent' : 'tone-inverse') : ''}`}>
              <h3 className="heading-3">{item.title}</h3>
              <p className="stat-value mt-5 text-4xl">{item.value}</p>
              <p className="mt-4 text-soft">{item.text}</p>
              <div className="mb-9 mt-7 border-t border-line pt-7">
                <Points item={item} />
              </div>
              {cta ? (
                <ActionLink link={{ href: cta.href, label: item.tag || cta.label }} kind={index === featuredIndex ? 'primary' : 'outline'} className="mt-auto w-full" />
              ) : null}
            </article>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}
