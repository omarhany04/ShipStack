import type { SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';

export function Quote({ section }: { section: SiteSection }) {
  const body = (
    <Reveal className="mx-auto max-w-4xl text-center">
      <blockquote className="heading-2 text-balance">{section.title}</blockquote>
      {section.text ? <p className="lead mt-7">{section.text}</p> : null}
    </Reveal>
  );

  if (section.variant === 'photo' && section.image) {
    return (
      <section id={section.id} className="hero-photo relative overflow-hidden py-32 sm:py-48">
        <Picture image={section.image} className="drift absolute inset-0 h-full w-full" />
        <div className="hero-scrim hero-scrim-even absolute inset-0" />
        <div className="wrap relative">{body}</div>
      </section>
    );
  }

  return (
    <section id={section.id} className={`tone-${section.tone} section`}>
      <div className="wrap">{body}</div>
    </section>
  );
}
