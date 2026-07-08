import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SiteLink, SiteSection } from '@/content/types';
import { Icon } from './Icon';
import { Reveal } from './Reveal';

export function SectionShell({
  section,
  children,
  className = '',
  bleed = false,
}: {
  section: SiteSection;
  children: ReactNode;
  className?: string;
  bleed?: boolean;
}) {
  return (
    <section id={section.id} className={`tone-${section.tone} section ${className}`}>
      {bleed ? children : <div className="wrap">{children}</div>}
    </section>
  );
}

export function SectionHeading({
  section,
  align = 'start',
  className = '',
}: {
  section: SiteSection;
  align?: 'start' | 'center' | 'split';
  className?: string;
}) {
  if (!section.title && !section.text) {
    return null;
  }

  const layout =
    align === 'center'
      ? 'mx-auto max-w-3xl text-center'
      : align === 'split'
        ? 'grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16'
        : 'max-w-3xl';

  return (
    <Reveal className={`${layout} ${className}`}>
      <div>
        {section.eyebrow ? <p className="eyebrow mb-4">{section.eyebrow}</p> : null}
        {section.title ? <h2 className="heading-2">{section.title}</h2> : null}
      </div>
      {section.text ? (
        <p className={`lead ${align === 'split' ? '' : 'mt-5'}`}>{section.text}</p>
      ) : null}
    </Reveal>
  );
}

export function ActionLink({
  link,
  kind = 'primary',
  className = '',
}: {
  link?: SiteLink;
  kind?: 'primary' | 'outline' | 'text';
  className?: string;
}) {
  if (!link?.label || !link.href) {
    return null;
  }

  const classes = `${kind === 'text' ? 'text-link' : `btn btn-${kind}`} ${className}`;
  const content = (
    <>
      {link.label}
      {kind === 'text' ? <Icon name="arrow" className="icon-directional h-4 w-4" /> : null}
    </>
  );

  return link.href.startsWith('/') ? (
    <Link href={link.href} className={classes}>
      {content}
    </Link>
  ) : (
    <a href={link.href} className={classes}>
      {content}
    </a>
  );
}

export function Actions({ section, className = '' }: { section: SiteSection; className?: string }) {
  if (!section.cta && !section.secondaryCta) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <ActionLink link={section.cta} />
      <ActionLink link={section.secondaryCta} kind="outline" />
    </div>
  );
}
