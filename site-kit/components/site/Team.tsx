import type { SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { SectionHeading, SectionShell } from './Section';

export function Team({ section }: { section: SiteSection }) {
  const items = section.items ?? [];

  if (section.variant === 'list') {
    return (
      <SectionShell section={section}>
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHeading section={section} />
          </div>
          <ul className="grid gap-10 sm:grid-cols-2 lg:col-span-8">
            {items.map((item) => (
              <li key={item.title} className="flex gap-5">
                {item.image ? <Picture image={item.image} sizes="6rem" className="media-small h-24 w-24 shrink-0" /> : null}
                <div>
                  <h3 className="heading-3">{item.title}</h3>
                  <p className="text-sm text-accent-ink">{item.tag}</p>
                  <p className="mt-2 text-soft">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="split" />
      <ul className={`mt-12 grid gap-6 sm:grid-cols-2 ${items.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        {items.map((item, index) => (
          <li key={item.title}>
            <Reveal delay={index * 70}>
              <div className="media overflow-hidden">
                <Picture image={item.image} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-[4/5] w-full transition duration-700 hover:scale-105" />
              </div>
              <h3 className="heading-3 mt-5">{item.title}</h3>
              <p className="text-soft">{item.tag}</p>
            </Reveal>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}
