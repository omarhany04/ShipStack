'use client';

import { useState } from 'react';
import type { SiteImage, SiteSection } from '@/content/types';
import { Lightbox } from './Lightbox';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { SectionHeading, SectionShell } from './Section';

interface Tile {
  image: SiteImage;
  title?: string;
}

// Four or seven tiles fill the mosaic without gaps, on two and on four columns.
const MOSAIC_SPANS = ['col-span-2 row-span-2', '', '', 'col-span-2', 'col-span-2', '', ''];

function TileButton({ tile, onOpen, className = '', sizes }: { tile: Tile; onOpen: () => void; className?: string; sizes: string }) {
  return (
    <button type="button" onClick={onOpen} className={`media group block cursor-zoom-in overflow-hidden ${className}`}>
      <Picture image={tile.image} sizes={sizes} className="h-full w-full transition duration-700 group-hover:scale-105" />
    </button>
  );
}

export function Gallery({ section }: { section: SiteSection }) {
  const [open, setOpen] = useState<number | null>(null);
  const tiles: Tile[] = [
    ...(section.items ?? []).flatMap((item) =>
      item.image ? [{ image: item.image, title: item.title }] : []
    ),
    ...(section.images ?? []).map((image) => ({ image })),
  ];

  if (tiles.length === 0) {
    return null;
  }

  const lightbox = <Lightbox images={tiles.map((tile) => tile.image)} index={open} onChange={setOpen} />;

  if (section.variant === 'rail') {
    return (
      <SectionShell section={section} bleed>
        <div className="wrap">
          <SectionHeading section={section} align="split" />
        </div>
        <div className="rail mt-12 flex snap-x gap-4 overflow-x-auto pb-4 sm:gap-6" tabIndex={0} role="region" aria-label={section.title ?? 'Gallery'}>
          {tiles.map((tile, index) => (
            <figure key={index} className="w-[78vw] shrink-0 snap-start sm:w-[26rem]">
              <TileButton tile={tile} onOpen={() => setOpen(index)} sizes="26rem" className="aspect-[4/5] w-full" />
              {tile.title ? <figcaption className="mt-4 text-soft">{tile.title}</figcaption> : null}
            </figure>
          ))}
        </div>
        {lightbox}
      </SectionShell>
    );
  }

  if (section.variant === 'columns') {
    return (
      <SectionShell section={section}>
        <SectionHeading section={section} align="center" />
        <div className="mt-12 grid grid-cols-3 gap-3 sm:gap-6">
          {[0, 1, 2].map((column) => (
            <div key={column} className="flex flex-col gap-3 sm:gap-6">
              {tiles
                .filter((_, index) => index % 3 === column)
                .map((tile, index) => (
                  <Reveal key={index} kind="picture" className="flex min-h-[9rem] flex-1 sm:min-h-[16rem]" delay={column * 80}>
                    <TileButton
                      tile={tile}
                      onOpen={() => setOpen(index * 3 + column)}
                      sizes="33vw"
                      className={`w-full ${(index + column) % 2 ? 'aspect-square' : 'aspect-[3/4]'}`}
                    />
                  </Reveal>
                ))}
            </div>
          ))}
        </div>
        {lightbox}
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} />
      <div className="mt-12 grid auto-rows-[11rem] grid-cols-2 gap-3 [grid-auto-flow:dense] sm:auto-rows-[15rem] sm:gap-4 lg:grid-cols-4">
        {tiles.slice(0, tiles.length >= 7 ? 7 : 4).map((tile, index) => (
          <TileButton key={index} tile={tile} onOpen={() => setOpen(index)} sizes="50vw" className={MOSAIC_SPANS[index]} />
        ))}
      </div>
      {lightbox}
    </SectionShell>
  );
}
