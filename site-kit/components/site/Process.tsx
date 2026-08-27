import type { SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { SectionHeading, SectionShell } from './Section';

export function Process({ section }: { section: SiteSection }) {
  const items = section.items ?? [];

  if (section.variant === 'photo' && section.image) {
    return (
      <SectionShell section={section}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <SectionHeading section={section} />
            <ol className="mt-10">
              {items.map((item, index) => (
                <li key={item.title} className="relative flex gap-6 pb-9 last:pb-0">
                  <span className="step-number">{index + 1}</span>
                  <div className="pt-1.5">
                    <h3 className="heading-3">{item.title}</h3>
                    <p className="mt-2 text-soft">{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <Reveal kind="picture" className="lg:col-span-5">
            <Picture image={section.image} sizes="(min-width: 1024px) 40vw, 100vw" className="media aspect-[4/5] w-full" />
          </Reveal>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="split" />
      <ol className={`mt-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 ${items.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        {items.map((item, index) => (
          <li key={item.title}>
            <Reveal delay={index * 80} className="border-t-2 border-accent-ink pt-6">
              <span className="stat-value text-3xl text-accent-ink">{index + 1}</span>
              <h3 className="heading-3 mt-6">{item.title}</h3>
              <p className="mt-3 text-soft">{item.text}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </SectionShell>
  );
}
