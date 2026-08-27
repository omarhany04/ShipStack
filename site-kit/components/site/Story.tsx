import type { SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { ActionLink, SectionShell } from './Section';

function Paragraphs({ text, className = '' }: { text?: string; className?: string }) {
  return (
    <div className={`space-y-5 ${className}`}>
      {(text ?? '').split(/\n+/).filter(Boolean).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}

export function Story({ section }: { section: SiteSection }) {
  if (section.variant === 'overlap') {
    return (
      <SectionShell section={section}>
        <div className="grid lg:grid-cols-12 lg:items-center">
          <Reveal kind="picture" className="lg:col-span-8 lg:col-start-1 lg:row-start-1">
            <Picture image={section.image} sizes="(min-width: 1024px) 66vw, 100vw" className="media aspect-[4/3] w-full lg:aspect-[16/11]" />
          </Reveal>
          <Reveal delay={120} className="relative mx-4 -mt-16 lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:mx-0 lg:mt-0">
            <div className="card p-7 sm:p-11">
              <h2 className="heading-2 text-3xl sm:text-4xl">{section.title}</h2>
              <Paragraphs text={section.text} className="mt-6 text-soft" />
              <ActionLink link={section.cta} kind="text" className="mt-7" />
            </div>
          </Reveal>
        </div>
      </SectionShell>
    );
  }

  if (section.variant === 'statement') {
    return (
      <SectionShell section={section}>
        <Reveal className="grid gap-10 lg:grid-cols-12">
          <h2 className="heading-2 lg:col-span-7">{section.title}</h2>
          <div className="lg:col-span-5 lg:pt-2">
            <Paragraphs text={section.text} className="lead" />
            <ActionLink link={section.cta} kind="text" className="mt-7" />
          </div>
        </Reveal>
        {section.image ? (
          <Reveal kind="picture" className="mt-14">
            <Picture image={section.image} className="media aspect-[16/9] w-full lg:aspect-[5/2]" />
          </Reveal>
        ) : null}
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          {section.eyebrow ? <p className="eyebrow mb-4">{section.eyebrow}</p> : null}
          <h2 className="heading-2">{section.title}</h2>
          <Paragraphs text={section.text} className="lead mt-6" />
          <ActionLink link={section.cta} className="mt-9" />
        </Reveal>
        <Reveal kind="picture" delay={100}>
          <Picture image={section.image} sizes="(min-width: 1024px) 50vw, 100vw" className="media aspect-[4/5] max-h-[44rem] w-full" />
        </Reveal>
      </div>
    </SectionShell>
  );
}
