import type { SiteSection } from '@/content/types';
import { Icon } from './Icon';
import { ActionLink, SectionHeading, SectionShell } from './Section';

export function Faq({ section }: { section: SiteSection }) {
  const items = section.items ?? [];
  const list = (
    <div className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <details key={item.title} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 [&::-webkit-details-marker]:hidden">
            <h3 className="heading-3">{item.title}</h3>
            <Icon name="plus" className="h-5 w-5 shrink-0 transition duration-300 group-open:rotate-45" />
          </summary>
          <p className="max-w-2xl pb-7 text-soft">{item.text}</p>
        </details>
      ))}
    </div>
  );

  if (section.variant === 'centered') {
    return (
      <SectionShell section={section}>
        <SectionHeading section={section} align="center" />
        <div className="mx-auto mt-12 max-w-3xl">{list}</div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading section={section} />
          <ActionLink link={section.cta} kind="text" className="mt-7" />
        </div>
        <div className="lg:col-span-7">{list}</div>
      </div>
    </SectionShell>
  );
}
