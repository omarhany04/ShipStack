import type { SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { Actions } from './Section';

export function Cta({ section }: { section: SiteSection }) {
  if (section.variant === 'photo' && section.image) {
    return (
      <section id={section.id} className="hero-photo relative overflow-hidden py-28 sm:py-40">
        <Picture image={section.image} className="drift absolute inset-0 h-full w-full" />
        <div className="hero-scrim hero-scrim-even absolute inset-0" />
        <Reveal className="wrap relative">
          <h2 className="heading-2 max-w-3xl">{section.title}</h2>
          <p className="lead mt-5 max-w-xl">{section.text}</p>
          <Actions section={section} className="mt-9" />
        </Reveal>
      </section>
    );
  }

  if (section.variant === 'panel') {
    return (
      <section id={section.id} className="tone-base section">
        <Reveal className="wrap">
          <div className="tone-inverse media grid overflow-hidden lg:grid-cols-2">
            <div className="flex flex-col justify-center p-8 sm:p-14">
              <h2 className="heading-2">{section.title}</h2>
              <p className="lead mt-5">{section.text}</p>
              <Actions section={section} className="mt-9" />
            </div>
            <Picture image={section.image} sizes="(min-width: 1024px) 50vw, 100vw" className="min-h-[18rem] h-full w-full" />
          </div>
        </Reveal>
      </section>
    );
  }

  return (
    <section id={section.id} className={`${section.variant === 'bold' ? 'tone-accent' : `tone-${section.tone}`} section`}>
      <Reveal className="wrap grid gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <h2 className="display display-page">{section.title}</h2>
          <p className="lead mt-6 max-w-xl">{section.text}</p>
        </div>
        <Actions section={section} className="lg:col-span-4 lg:justify-end" />
      </Reveal>
    </section>
  );
}
