import { Fragment, type CSSProperties } from 'react';
import type { SiteSection } from '@/content/types';
import { Picture } from './Picture';
import { Actions } from './Section';

function Title({ section, className = '' }: { section: SiteSection; className?: string }) {
  const isLong = (section.title?.length ?? 0) > 46;
  return (
    <h1 className={`${isLong ? 'display display-long' : 'display'} ${className}`}>
      <Words text={section.title ?? ''} />
    </h1>
  );
}

/** Brings a headline in word by word. */
function Words({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  // Separate boxes would change the reading order of a title that mixes two scripts.
  const isMixed = /[\u0600-\u06FF]/.test(text) && /[a-z]/i.test(text);
  if (isMixed || words.length > 16) {
    return <span className="enter block">{text}</span>;
  }
  return words.map((word, index) => (
    <Fragment key={index}>
      <span className="word" style={{ '--i': index } as CSSProperties}>
        {word}
      </span>{' '}
    </Fragment>
  ));
}

function Eyebrow({ section }: { section: SiteSection }) {
  return section.eyebrow ? <p className="eyebrow enter mb-5">{section.eyebrow}</p> : null;
}

function Fullbleed({ section }: { section: SiteSection }) {
  return (
    <section className="hero-photo relative flex min-h-[min(92svh,58rem)] items-end overflow-hidden">
      <Picture image={section.image} priority className="hero-image absolute inset-0 h-full w-full" />
      <div className="hero-scrim absolute inset-0" />
      <div className="wrap relative pb-14 pt-40 sm:pb-20">
        <Eyebrow section={section} />
        <Title section={section} className="max-w-5xl" />
        <div className="mt-7 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <p className="lead enter enter-late max-w-xl">{section.text}</p>
          <Actions section={section} className="enter enter-late shrink-0" />
        </div>
      </div>
    </section>
  );
}

function Split({ section }: { section: SiteSection }) {
  return (
    <section className={`tone-${section.tone} grid lg:min-h-[min(88svh,54rem)] lg:grid-cols-2`}>
      <div className="hero-split-copy flex flex-col justify-center py-16 lg:py-24">
        <Eyebrow section={section} />
        <Title section={section} />
        <p className="lead enter enter-late mt-7 max-w-lg">{section.text}</p>
        <Actions section={section} className="enter enter-late mt-9" />
      </div>
      <div className="relative min-h-[24rem] overflow-hidden lg:min-h-full">
        <Picture image={section.image} priority sizes="(min-width: 1024px) 50vw, 100vw" className="hero-image absolute inset-0 h-full w-full" />
      </div>
    </section>
  );
}

function Editorial({ section }: { section: SiteSection }) {
  return (
    <section className={`tone-${section.tone} pt-12 sm:pt-20`}>
      <div className="wrap">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <Eyebrow section={section} />
            <Title section={section} />
          </div>
          <div className="lg:col-span-4 lg:pb-3">
            <p className="lead enter enter-late">{section.text}</p>
            <Actions section={section} className="enter enter-late mt-7" />
          </div>
        </div>
      </div>
      <div className="wrap mt-12 sm:mt-16">
        <Picture image={section.image} priority className="media aspect-[4/3] w-full sm:aspect-[21/9]" />
      </div>
    </section>
  );
}

function Collage({ section }: { section: SiteSection }) {
  const [first, second, third] = [section.image, ...(section.images ?? [])];
  return (
    <section className={`tone-${section.tone} overflow-hidden py-14 sm:py-20`}>
      <div className="wrap grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <Eyebrow section={section} />
          <Title section={section} />
          <p className="lead enter enter-late mt-7">{section.text}</p>
          <Actions section={section} className="enter enter-late mt-9" />
        </div>
        <div className="grid grid-cols-6 grid-rows-6 gap-3 sm:gap-5 lg:col-span-7 lg:h-[38rem]">
          <Picture image={first} priority sizes="50vw" className="media col-span-4 row-span-6 h-full min-h-[22rem] w-full" />
          <Picture image={second ?? first} priority sizes="25vw" className={`media col-span-2 h-full w-full ${third ? 'row-span-3' : 'row-span-6'}`} />
          {third && <Picture image={third} priority sizes="25vw" className="media col-span-2 row-span-3 h-full w-full" />}
        </div>
      </div>
    </section>
  );
}

function Centered({ section }: { section: SiteSection }) {
  return (
    <section className={`tone-${section.tone} hero-backdrop pt-16 text-center sm:pt-24`}>
      <div className="wrap">
        <Eyebrow section={section} />
        <Title section={section} className="mx-auto max-w-5xl" />
        <p className="lead enter enter-late mx-auto mt-7 max-w-2xl">{section.text}</p>
        <Actions section={section} className="enter enter-late mt-9 justify-center" />
        <Picture image={section.image} priority className="media enter enter-late mt-14 aspect-[4/3] w-full sm:aspect-[2/1]" />
      </div>
    </section>
  );
}

function Poster({ section }: { section: SiteSection }) {
  return (
    <section className="tone-accent relative overflow-hidden">
      <div className="wrap grid gap-10 pb-0 pt-14 lg:min-h-[min(86svh,52rem)] lg:grid-cols-12 lg:pt-20">
        <div className="flex flex-col justify-between gap-10 lg:col-span-7 lg:pb-20">
          <div>
            <Eyebrow section={section} />
            <Title section={section} />
          </div>
          <div className="max-w-md">
            <p className="lead enter enter-late">{section.text}</p>
            <Actions section={section} className="enter enter-late mt-7" />
          </div>
        </div>
        <div className="relative min-h-[22rem] lg:col-span-5">
          <Picture image={section.image} priority sizes="(min-width: 1024px) 42vw, 100vw" className="media media-bottom absolute inset-0 h-full w-full" />
        </div>
      </div>
    </section>
  );
}

function Framed({ section }: { section: SiteSection }) {
  return (
    <section className={`tone-${section.tone} p-3 sm:p-5`}>
      <div className="hero-photo media relative flex min-h-[min(84svh,52rem)] items-center justify-center overflow-hidden text-center">
        <Picture image={section.image} priority className="hero-image absolute inset-0 h-full w-full" />
        <div className="hero-scrim hero-scrim-even absolute inset-0" />
        <div className="relative max-w-5xl px-6 py-20">
          <Eyebrow section={section} />
          <Title section={section} />
          <p className="lead enter enter-late mx-auto mt-6 max-w-xl">{section.text}</p>
          <Actions section={section} className="enter enter-late mt-9 justify-center" />
        </div>
      </div>
    </section>
  );
}

function Strip({ section }: { section: SiteSection }) {
  const images = [section.image, ...(section.images ?? [])].filter(Boolean);
  return (
    <section className={`tone-${section.tone} overflow-hidden pt-16 sm:pt-24`}>
      <div className="wrap">
        <Title section={section} className="max-w-6xl" />
        <div className="mt-8 flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
          <p className="lead enter enter-late max-w-xl">{section.text}</p>
          <Actions section={section} className="enter enter-late shrink-0" />
        </div>
      </div>
      <div className="mt-14 grid grid-cols-2 gap-3 px-3 sm:gap-5 sm:px-5 lg:grid-cols-4">
        {images.slice(0, 4).map((image, index) => (
          <Picture
            key={index}
            image={image}
            priority
            sizes="(min-width: 1024px) 25vw, 50vw"
            className={`media aspect-[3/4] w-full ${index % 2 ? 'lg:mt-14' : 'lg:mb-14'} ${images.length === 3 && index === 2 ? 'max-lg:col-span-2 max-lg:aspect-[3/2]' : ''}`}
          />
        ))}
      </div>
    </section>
  );
}

function Reel({ section }: { section: SiteSection }) {
  const images = [section.image, ...(section.images ?? [])].filter(Boolean);
  const columns = [images.filter((_, index) => index % 2 === 0), images.filter((_, index) => index % 2 === 1)];
  return (
    <section className={`tone-${section.tone} overflow-hidden`}>
      <div className="wrap grid items-center gap-12 pt-14 lg:min-h-[min(88svh,54rem)] lg:grid-cols-12 lg:pt-0">
        <div className="lg:col-span-6 lg:py-20">
          <Eyebrow section={section} />
          <Title section={section} />
          <p className="lead enter enter-late mt-7 max-w-xl">{section.text}</p>
          <Actions section={section} className="enter enter-late mt-9" />
        </div>
        <div className="reel grid h-[26rem] grid-cols-2 gap-3 overflow-hidden sm:gap-5 lg:col-span-6 lg:h-[min(88svh,54rem)]">
          {columns.map((column, index) => (
            <div key={index} className={`reel-column flex flex-col ${index ? 'reel-column-down' : ''}`}>
              {[...column, ...column, ...column, ...column].map((image, position) => (
                <div key={position} aria-hidden={position >= column.length || undefined} className="pb-3 sm:pb-5">
                  <Picture image={image} priority={position < 2} sizes="(min-width: 1024px) 25vw, 50vw" className="media aspect-[3/4] w-full" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PageBanner({ section }: { section: SiteSection }) {
  return (
    <section className="hero-photo relative flex min-h-[24rem] items-end overflow-hidden sm:min-h-[30rem]">
      <Picture image={section.image} priority className="hero-image absolute inset-0 h-full w-full" />
      <div className="hero-scrim absolute inset-0" />
      <div className="wrap relative pb-12 pt-36">
        <h1 className="display display-page max-w-4xl">
          <Words text={section.title ?? ''} />
        </h1>
        <p className="lead enter enter-late mt-5 max-w-2xl">{section.text}</p>
      </div>
    </section>
  );
}

function PageSimple({ section }: { section: SiteSection }) {
  return (
    <section className={`tone-${section.tone} hero-backdrop pb-6 pt-16 sm:pt-24`}>
      <div className="wrap grid gap-6 lg:grid-cols-12 lg:items-end">
        <h1 className="display display-page lg:col-span-7">
          <Words text={section.title ?? ''} />
        </h1>
        <p className="lead enter enter-late lg:col-span-5 lg:pb-2">{section.text}</p>
      </div>
    </section>
  );
}

function PageAside({ section }: { section: SiteSection }) {
  return (
    <section className="tone-tint">
      <div className="wrap grid gap-10 py-14 lg:grid-cols-12 lg:items-center lg:py-20">
        <div className="lg:col-span-7">
          <Eyebrow section={section} />
          <h1 className="display display-page">
            <Words text={section.title ?? ''} />
          </h1>
          <p className="lead enter enter-late mt-6 max-w-xl">{section.text}</p>
          <Actions section={section} className="mt-8" />
        </div>
        <Picture image={section.image} priority sizes="(min-width: 1024px) 40vw, 100vw" className="media aspect-[4/3] w-full lg:col-span-5" />
      </div>
    </section>
  );
}

const VARIANTS = {
  fullbleed: Fullbleed,
  split: Split,
  editorial: Editorial,
  collage: Collage,
  centered: Centered,
  poster: Poster,
  framed: Framed,
  strip: Strip,
  reel: Reel,
  'page-banner': PageBanner,
  'page-simple': PageSimple,
  'page-aside': PageAside,
} as const;

export function Hero({ section }: { section: SiteSection }) {
  const Variant = VARIANTS[section.variant as keyof typeof VARIANTS] ?? Split;
  return <Variant section={section} />;
}
