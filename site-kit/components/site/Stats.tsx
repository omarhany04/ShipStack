import type { SiteSection } from '@/content/types';
import { CountUp } from './CountUp';
import { Reveal } from './Reveal';
import { SectionHeading, SectionShell } from './Section';

export function Stats({ section }: { section: SiteSection }) {
  const items = (section.items ?? []).slice(0, 4);
  if (items.length === 0) {
    return null;
  }

  if (section.variant === 'stack') {
    return (
      <SectionShell section={section}>
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
          <SectionHeading section={section} />
          <dl className="divide-y divide-line border-y border-line">
            {items.map((item) => (
              <div key={item.title} className="flex items-baseline justify-between gap-6 py-6">
                <dt className="text-soft">{item.title}</dt>
                <dd className="stat-value text-end text-4xl sm:text-5xl">
                  <CountUp value={item.value ?? ''} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="split" className="mb-14" />
      <dl className={`grid gap-x-8 gap-y-10 ${items.length === 3 ? 'sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'}`}>
        {items.map((item, index) => (
          <Reveal key={item.title} delay={index * 70} className="flex flex-col-reverse justify-end border-t border-line pt-6">
            <dt className="mt-3 text-soft">{item.title}</dt>
            <dd className="stat-value text-4xl sm:text-6xl">
              <CountUp value={item.value ?? ''} />
            </dd>
          </Reveal>
        ))}
      </dl>
    </SectionShell>
  );
}
