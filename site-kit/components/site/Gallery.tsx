import type { SiteImage, SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { SectionHeading, SectionShell } from './Section';

interface Tile {
  image: SiteImage;
  title?: string;
}

// Four or seven tiles fill the mosaic without gaps, on two and on four columns.
const MOSAIC_SPANS = ['col-span-2 row-span-2', '', '', 'col-span-2', 'col-span-2', '', ''];

export function Gallery({ section }: { section: SiteSection }) {
  const tiles: Tile[] = [
    ...(section.items ?? []).flatMap((item) =>
      item.image ? [{ image: item.image, title: item.title }] : []
    ),
    ...(section.images ?? []).map((image) => ({ image })),
  ];

  if (tiles.length === 0) {
    return null;
  }

  if (section.variant === 'rail') {
    return (
      <SectionShell section={section} bleed>
        <div className="wrap">
          <SectionHeading section={section} align="split" />
        </div>
        <div className="rail mt-12 flex snap-x gap-4 overflow-x-auto pb-4 sm:gap-6" tabIndex={0} role="region" aria-label={section.title ?? 'Gallery'}>
          {tiles.map((tile, index) => (
            <figure key={index} className="w-[78vw] shrink-0 snap-start sm:w-[26rem]">
              <Picture image={tile.image} sizes="26rem" className="media aspect-[4/5] w-full" />
              {tile.title ? <figcaption className="mt-4 text-soft">{tile.title}</figcaption> : null}
            </figure>
          ))}
        </div>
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
                  <Reveal key={index} className="flex min-h-[9rem] flex-1 sm:min-h-[16rem]" delay={column * 80}>
                    <Picture image={tile.image} sizes="33vw" className={`media h-full w-full ${(index + column) % 2 ? 'aspect-square' : 'aspect-[3/4]'}`} />
                  </Reveal>
                ))}
            </div>
          ))}
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <SectionHeading section={section} />
      <div className="mt-12 grid auto-rows-[11rem] grid-cols-2 gap-3 [grid-auto-flow:dense] sm:auto-rows-[15rem] sm:gap-4 lg:grid-cols-4">
        {tiles.slice(0, tiles.length >= 7 ? 7 : 4).map((tile, index) => (
          <figure key={index} className={`group relative overflow-hidden media ${MOSAIC_SPANS[index]}`}>
            <Picture image={tile.image} sizes="50vw" className="h-full w-full transition duration-700 group-hover:scale-105" />
          </figure>
        ))}
      </div>
    </SectionShell>
  );
}
