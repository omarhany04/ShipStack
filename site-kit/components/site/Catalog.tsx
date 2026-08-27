'use client';

import { useState } from 'react';
import { site } from '@/content/site';
import type { SectionItem, SiteSection } from '@/content/types';
import { AddToCart } from './Cart';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { ActionLink, SectionHeading, SectionShell } from './Section';

function Filters({
  tags,
  active,
  onChange,
}: {
  tags: string[];
  active: string | null;
  onChange: (tag: string | null) => void;
}) {
  if (tags.length < 2) {
    return null;
  }

  return (
    <div className="mt-8 flex flex-wrap gap-2">
      {[null, ...tags].map((tag) => (
        <button
          key={tag ?? 'all'}
          type="button"
          aria-pressed={active === tag}
          onClick={() => onChange(tag)}
          className={`chip ${active === tag ? 'chip-active' : ''}`}
        >
          {tag ?? site.labels.all}
        </button>
      ))}
    </div>
  );
}

function MenuList({ items }: { items: SectionItem[] }) {
  return (
    <div className="mt-12 grid gap-x-16 gap-y-8 lg:grid-cols-2">
      {items.map((item) => (
        <article key={item.title} className="flex gap-5">
          {item.image ? (
            <Picture image={item.image} sizes="6rem" className="media-small h-20 w-20 shrink-0" />
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-3">
              <h3 className="heading-3">{item.title}</h3>
              <span aria-hidden="true" className="flex-1 border-b border-dotted border-current opacity-30" />
              <span className="shrink-0 font-semibold tabular-nums">{item.value}</span>
            </div>
            <p className="mt-2 text-soft">{item.text}</p>
            <AddToCart item={item} className="mt-4" />
          </div>
        </article>
      ))}
    </div>
  );
}

function Cards({ items }: { items: SectionItem[] }) {
  return (
    <div className={`mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 ${items.length % 4 === 0 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
      {items.map((item, index) => (
        <Reveal key={item.title} delay={(index % 3) * 70} className="group">
          <div className="media overflow-hidden">
            <Picture image={item.image} sizes="(min-width: 1024px) 33vw, 50vw" className="aspect-[4/5] w-full transition duration-700 group-hover:scale-105" />
          </div>
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="heading-3">{item.title}</h3>
            <span className="shrink-0 font-semibold tabular-nums">{item.value}</span>
          </div>
          <p className="mt-2 text-soft">{item.text}</p>
          <AddToCart item={item} className="mt-5" />
        </Reveal>
      ))}
    </div>
  );
}

function Tiles({ items }: { items: SectionItem[] }) {
  return (
    <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:gap-6">
      {items.map((item) => (
        <article key={item.title} className="card card-hover grid overflow-hidden sm:grid-cols-5">
          <Picture image={item.image} sizes="(min-width: 640px) 20vw, 100vw" className="aspect-[3/2] h-full w-full sm:col-span-2 sm:aspect-auto" />
          <div className="flex flex-col p-6 sm:col-span-3">
            {item.tag ? <p className="text-sm text-soft">{item.tag}</p> : null}
            <h3 className="heading-3 mt-1">{item.title}</h3>
            <p className="mb-6 mt-2 text-soft">{item.text}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg font-semibold tabular-nums">{item.value}</p>
              <AddToCart item={item} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

const VARIANTS = { cards: Cards, menu: MenuList, tiles: Tiles } as const;

export function Catalog({ section }: { section: SiteSection }) {
  const [active, setActive] = useState<string | null>(null);
  const items = section.items ?? [];
  const tags = [...new Set(items.map((item) => item.tag).filter((tag): tag is string => Boolean(tag)))];
  const visible = active ? items.filter((item) => item.tag === active) : items;
  const Variant = VARIANTS[section.variant as keyof typeof VARIANTS] ?? Cards;

  if (items.length === 0) {
    return null;
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="split" />
      <Filters tags={tags} active={active} onChange={setActive} />
      <Variant items={visible} />
      <ActionLink link={section.cta} kind="outline" className="mt-12" />
    </SectionShell>
  );
}
