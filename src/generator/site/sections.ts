import { DIRECTIONS } from './directions';
import type { PhotoPicker } from './images';
import { asList, asObject, cleanText, compact, oneOf, parseItem, SECTION_TYPES, type RawObject } from './parse';
import { pick, shuffle, type Random } from './random';
import { capitalize } from './text';
import type {
  DescribedImage,
  SectionItem,
  SectionTone,
  SectionType,
  SiteImage,
  SiteLink,
  SiteSection,
  SiteTheme,
} from './types';

export interface SectionContext {
  theme: SiteTheme;
  random: Random;
  photos: PhotoPicker;
  uploads: DescribedImage[];
  routes: string[];
  contactHref: string;
  photoSubject: string;
  language: string;
  /** Images already on the site by description, so an edit can refer to them. */
  knownImages: Map<string, SiteImage>;
  /** Variants already on the site, so the same layout is not repeated on every page. */
  usedVariants: Map<string, number>;
}

export const VARIANTS: Record<SectionType, string[]> = {
  hero: ['fullbleed', 'split', 'editorial', 'collage', 'centered', 'poster', 'framed', 'strip', 'reel'],
  marquee: ['scroll', 'row'],
  features: ['cards', 'bento', 'rows', 'list', 'media'],
  gallery: ['mosaic', 'rail', 'columns'],
  catalog: ['cards', 'menu', 'tiles'],
  story: ['side', 'overlap', 'statement'],
  stats: ['row', 'stack'],
  quote: ['plain', 'photo'],
  testimonials: ['spotlight', 'rail', 'wall'],
  pricing: ['cards', 'table'],
  process: ['steps', 'photo'],
  team: ['grid', 'list'],
  faq: ['side', 'centered'],
  cta: ['photo', 'panel', 'bold', 'plain'],
  contact: ['details', 'photo'],
};
const TONES: SectionTone[] = ['base', 'tint', 'inverse', 'accent'];
const PAGE_HEROES = ['page-banner', 'page-simple', 'page-aside'];

const MINIMUM_ITEMS: Partial<Record<SectionType, number>> = {
  marquee: 3, features: 2, catalog: 3, stats: 3, testimonials: 1, pricing: 2, process: 3, team: 2, faq: 2,
};
const MAXIMUM_ITEMS: Partial<Record<SectionType, number>> = {
  marquee: 10, features: 6, catalog: 12, stats: 4, testimonials: 6, pricing: 4, process: 6, team: 8, faq: 8, contact: 8, gallery: 9,
};
const TITLED_TYPES: SectionType[] = ['hero', 'story', 'quote', 'cta', 'contact', 'features', 'catalog', 'pricing', 'process', 'faq'];

/** Variants that show the section's own photo. */
const PHOTO_VARIANTS = new Set([
  'hero:fullbleed', 'hero:split', 'hero:editorial', 'hero:collage', 'hero:centered', 'hero:poster', 'hero:framed', 'hero:strip', 'hero:reel',
  'hero:page-banner', 'hero:page-aside', 'features:bento', 'features:media', 'story:side', 'story:overlap', 'story:statement',
  'quote:photo', 'process:photo', 'cta:photo', 'cta:panel', 'contact:photo',
]);
const PORTRAIT_VARIANTS = new Set(['hero:split', 'hero:poster', 'hero:collage', 'hero:strip', 'hero:reel', 'features:media', 'story:side', 'process:photo']);

export function getProblem(raw: RawObject): string | null {
  const type = oneOf(raw.type, SECTION_TYPES);
  if (!type) {
    return `unknown section type "${String(raw.type)}"`;
  }
  if (TITLED_TYPES.includes(type) && !cleanText(raw.title)) {
    return `${type} has no title`;
  }
  const minimum = MINIMUM_ITEMS[type] ?? 0;
  return asList(raw.items).filter((item) => parseItem(item)).length < minimum
    ? `${type} needs at least ${minimum} items`
    : null;
}

function findUpload(reference: unknown, context: SectionContext): SiteImage | undefined {
  const index = typeof reference === 'string' ? reference.match(/^upload-(\d+)$/i)?.[1] : undefined;
  const upload = index ? context.uploads[Number(index) - 1] : undefined;
  return upload ? { src: upload.src, alt: upload.description } : undefined;
}

function resolveImage(
  reference: unknown,
  alt: string,
  orientation: 'l' | 'p',
  context: SectionContext,
  required: boolean
): SiteImage | undefined {
  const existing = findUpload(reference, context) ?? context.knownImages.get(String(reference));
  if (existing) {
    return existing;
  }
  const subject = cleanText(reference, 120);
  return (
    (subject && context.photos.pick(subject, alt, orientation)) ||
    (required && context.photos.pick(context.photoSubject, alt, orientation)) ||
    (subject && required && context.photos.pick(subject, alt, orientation, true)) ||
    (required && context.photos.pick(context.photoSubject, alt, orientation, true)) ||
    undefined
  );
}

export function resolveLink(value: unknown, context: Pick<SectionContext, 'routes' | 'contactHref'>): SiteLink | undefined {
  const raw = asObject(value);
  const label = cleanText(raw.label, 40);
  if (!label) {
    return undefined;
  }
  const target = cleanText(raw.to ?? raw.route ?? raw.href, 300) ?? '';
  const isExternal = /^(https:\/\/|mailto:|tel:)/i.test(target);
  if (isExternal || target === '/dashboard') {
    return { label, href: target };
  }
  // Models sometimes leave out the slash or shorten a route, as in "rooms" for "/rooms-and-rates".
  const words = target.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const route =
    context.routes.find((entry) => entry === target) ??
    context.routes.find((entry) => words.length > 0 && words.every((word) => entry.split(/[/-]/).includes(word)));
  return { label, href: route && route !== '/' ? route : context.contactHref };
}

function resolveItems(type: SectionType, raw: RawObject, context: SectionContext) {
  const wantsPhotos = ['catalog', 'gallery', 'features', 'team', 'testimonials'].includes(type);
  const items = asList(raw.items)
    .slice(0, MAXIMUM_ITEMS[type] ?? 8)
    .flatMap((entry): SectionItem[] => {
      const item = parseItem(entry);
      if (!item) {
        return [];
      }
      if (item.image || !wantsPhotos) {
        return [item];
      }
      // Stock portraits must not stand in for named people.
      const isPerson = type === 'team' || type === 'testimonials';
      const image = isPerson
        ? findUpload(entry.photo, context)
        : resolveImage(entry.photo, item.title, type === 'catalog' ? 'p' : 'l', context, false);
      return [compact({ ...item, image })];
    });

  // When most of a catalog is illustrated, related photos complete it so it can be shown as cards.
  const illustrated = items.filter((item) => item.image).length;
  if (type !== 'catalog' || illustrated === items.length) {
    return items;
  }
  // The client's own pictures always stay.
  const withoutImages = items.map((item): SectionItem =>
    item.image?.src.startsWith('https://') ? compact({ ...item, image: undefined }) : item
  );
  if (illustrated * 3 < items.length) {
    return withoutImages;
  }
  const subjects = asList(raw.items).map((item) => cleanText(item.photo, 120)).filter(Boolean);
  const completed = items.map((item) => {
    const image = [...subjects, context.photoSubject].reduce<SiteImage | null | undefined>(
      (found, subject) => found ?? context.photos.pick(subject as string, item.title, 'p'),
      item.image
    );
    return compact({ ...item, image: image ?? undefined });
  });
  return completed.every((item) => item.image) ? completed : withoutImages;
}

function getUsableVariants(type: SectionType, items: SectionItem[], isPageHero: boolean, context: SectionContext) {
  if (type === 'hero') {
    return isPageHero ? PAGE_HEROES : DIRECTIONS[context.theme.direction].heroes;
  }

  const allIllustrated = items.length > 0 && items.every((item) => item.image);
  return VARIANTS[type].filter((variant) => {
    switch (`${type}:${variant}`) {
      case 'features:rows':
        return allIllustrated && items.length <= 4;
      case 'features:cards':
      case 'features:bento':
        return items.length >= 3;
      case 'features:media':
        return items.length <= 6;
      case 'catalog:cards':
      case 'catalog:tiles':
        return allIllustrated;
      case 'team:grid':
        return allIllustrated;
      case 'testimonials:wall':
      case 'testimonials:rail':
        return items.length >= 3;
      default:
        return true;
    }
  });
}

/** Prefers layouts without a photo once only repeated photos are left for this section. */
function avoidRepeatedPhotos(type: SectionType, options: string[], photo: unknown, context: SectionContext) {
  const plain = options.filter((variant) => !PHOTO_VARIANTS.has(`${type}:${variant}`));
  const subject = cleanText(photo, 120) ?? '';
  const isKnown = Boolean(findUpload(photo, context) ?? context.knownImages.get(subject));
  return plain.length === 0 || isKnown || context.photos.hasFresh(subject, context.photoSubject) ? options : plain;
}

function chooseVariant(type: SectionType, options: string[], context: SectionContext) {
  const usage = (variant: string) => context.usedVariants.get(`${type}:${variant}`) ?? 0;
  const least = Math.min(...options.map(usage));
  const variant = pick(context.random, options.filter((option) => usage(option) === least));
  context.usedVariants.set(`${type}:${variant}`, usage(variant) + 1);
  return variant;
}

function capitalizeItem(item: SectionItem): SectionItem {
  return compact({
    ...item,
    title: capitalize(item.title),
    text: item.text && capitalize(item.text),
    points: item.points?.map(capitalize),
  });
}

function capitalizeLink(link: SiteLink | undefined) {
  return link && { ...link, label: capitalize(link.label) };
}

/** Turns model output into a section that is guaranteed to render, or null when it is unusable. */
export function buildSection(raw: RawObject, id: string, isPageHero: boolean, context: SectionContext): SiteSection | null {
  if (getProblem(raw)) {
    return null;
  }

  const type = oneOf(raw.type, SECTION_TYPES) as SectionType;
  const title = cleanText(raw.title, 240);
  const items = resolveItems(type, raw, context).map(capitalizeItem);
  const options = avoidRepeatedPhotos(type, getUsableVariants(type, items, isPageHero, context), raw.photo, context);
  const requested = cleanText(raw.variant, 30);
  const variant = requested && options.concat(type === 'hero' && !isPageHero ? VARIANTS.hero : []).includes(requested)
    ? requested
    : chooseVariant(type, options, context);
  const section = compact<SiteSection>({
    id,
    type,
    variant,
    tone: oneOf(raw.tone, TONES) ?? 'base',
    eyebrow: type === 'hero' || type === 'story' ? cleanText(raw.eyebrow, 60) : undefined,
    title: title && capitalize(title),
    text: capitalize(cleanText(raw.text, 2400) ?? '') || undefined,
    items: items.length > 0 ? items : undefined,
    cta: capitalizeLink(resolveLink(raw.cta, context)),
    secondaryCta: capitalizeLink(resolveLink(raw.secondaryCta, context)),
  });
  attachImages(section, raw, context);
  return type === 'gallery' && countImages(section) < 4 ? null : section;
}

function countImages(section: SiteSection) {
  return (section.images?.length ?? 0) + (section.items ?? []).filter((item) => item.image).length;
}

/** Gives a section the pictures its layout shows, keeping the ones it already has. */
function attachImages(section: SiteSection, raw: RawObject, context: SectionContext) {
  const key = `${section.type}:${section.variant}`;
  const alt = section.title ?? context.photoSubject;
  if (PHOTO_VARIANTS.has(key) && !section.image) {
    section.image = resolveImage(raw.photo, alt, PORTRAIT_VARIANTS.has(key) ? 'p' : 'l', context, true);
  }

  const wanted = section.type === 'gallery' ? 7 : key === 'hero:strip' || key === 'hero:reel' ? 3 : key === 'hero:collage' ? 2 : 0;
  const references: unknown[] = [...(Array.isArray(raw.photos) ? raw.photos : []), raw.photo, context.photoSubject].filter(Boolean);
  for (let index = 0; countImages(section) < wanted && index < references.length * wanted; index += 1) {
    const image = resolveImage(references[index % references.length], alt, section.type === 'gallery' ? 'l' : 'p', context, false);
    const isShown = image?.src === section.image?.src || section.images?.some((entry) => entry.src === image?.src);
    if (image && !isShown) {
      section.images = [...(section.images ?? []), image];
    }
  }
}

/** Applies a partial change to a section. Everything the change leaves out stays as it was. */
export function mergeSection(current: SiteSection, raw: RawObject, context: SectionContext): SiteSection {
  const next: SiteSection = {
    ...current,
    ...compact({
      tone: oneOf(raw.tone, TONES) ?? current.tone,
      eyebrow: cleanText(raw.eyebrow, 60),
      title: cleanText(raw.title, 240),
      text: cleanText(raw.text, 2400),
      cta: resolveLink(raw.cta, context),
      secondaryCta: resolveLink(raw.secondaryCta, context),
    }),
  };

  if (raw.cta === null) {
    delete next.cta;
  }
  if (raw.secondaryCta === null) {
    delete next.secondaryCta;
  }

  if (Array.isArray(raw.items)) {
    const previous = new Map((current.items ?? []).map((item) => [item.title, item.image]));
    const items = resolveItems(current.type, raw, context).map((item) =>
      compact({ ...item, image: item.image ?? previous.get(item.title) })
    );
    if (items.length >= (MINIMUM_ITEMS[current.type] ?? 1)) {
      next.items = items;
    }
  }

  const isPageHero = PAGE_HEROES.includes(current.variant);
  const usable = getUsableVariants(current.type, next.items ?? [], isPageHero, context);
  const requested = cleanText(raw.variant, 30);
  if (requested && (usable.includes(requested) || (current.type === 'hero' && !isPageHero && VARIANTS.hero.includes(requested)))) {
    next.variant = requested;
  } else if (current.type !== 'hero' && !usable.includes(current.variant)) {
    next.variant = chooseVariant(current.type, usable, context);
  }

  if (raw.photo && raw.photo !== current.image?.alt) {
    delete next.image;
  }
  if (Array.isArray(raw.photos)) {
    delete next.images;
  }
  attachImages(next, raw, context);
  return next;
}

/** Lays an existing section out again for a new design direction. */
export function restyleSection(section: SiteSection, context: SectionContext): SiteSection {
  const isPageHero = PAGE_HEROES.includes(section.variant);
  const options = getUsableVariants(section.type, section.items ?? [], isPageHero, context);
  const next = { ...section, variant: chooseVariant(section.type, options, context) };
  attachImages(next, {}, context);
  return next;
}

const TONE_RHYTHMS: SectionTone[][] = [
  ['base', 'tint', 'base', 'inverse', 'base', 'tint'],
  ['tint', 'base', 'inverse', 'base', 'tint', 'base'],
  ['base', 'inverse', 'base', 'tint', 'base', 'base'],
  ['base', 'base', 'tint', 'base', 'inverse', 'tint'],
  ['inverse', 'base', 'tint', 'base', 'accent', 'base'],
];

/** Gives a page its light and dark rhythm. Bands of colour stay rare so they keep their impact. */
export function assignTones(sections: SiteSection[], random: Random) {
  const rhythm = pick(random, TONE_RHYTHMS);
  let step = 0;
  let accents = sections.some((section) => section.type === 'hero' && section.variant === 'poster') ? 1 : 0;

  sections.forEach((section, index) => {
    if (section.type === 'hero') {
      section.tone = section.variant === 'centered' || section.variant === 'split' ? pick(random, ['base', 'tint'] as const) : 'base';
      return;
    }
    if (section.type === 'marquee') {
      section.tone = pick(random, accents === 0 ? (['accent', 'inverse', 'base'] as const) : (['inverse', 'base'] as const));
      accents += section.tone === 'accent' ? 1 : 0;
      return;
    }

    let tone = rhythm[step % rhythm.length];
    step += 1;
    const isLast = index === sections.length - 1;
    // The footer is usually dark, so a dark last section would run into it.
    if (isLast && (tone === 'inverse' || section.type === 'cta')) {
      tone = accents === 0 && section.type === 'cta' ? 'accent' : 'tint';
    }
    if (tone === 'accent' && accents > 0) {
      tone = 'tint';
    }
    if (tone !== 'base' && sections[index - 1]?.tone === tone) {
      tone = 'base';
    }
    accents += tone === 'accent' || (section.type === 'cta' && section.variant === 'bold') ? 1 : 0;
    section.tone = tone;
  });
}

const OUTLINES: Record<string, { core: SectionType[]; extra: SectionType[] }> = {
  store: { core: ['catalog', 'story', 'features'], extra: ['gallery', 'quote', 'faq', 'marquee', 'process'] },
  restaurant: { core: ['catalog', 'story', 'gallery'], extra: ['quote', 'marquee', 'features', 'faq'] },
  service: { core: ['catalog', 'features', 'story', 'gallery'], extra: ['process', 'faq', 'pricing', 'quote', 'marquee'] },
  portfolio: { core: ['gallery', 'story', 'features'], extra: ['process', 'quote', 'marquee', 'faq'] },
  company: { core: ['features', 'story', 'process', 'gallery'], extra: ['catalog', 'faq', 'quote', 'marquee'] },
  event: { core: ['story', 'process', 'features', 'gallery'], extra: ['pricing', 'faq', 'marquee', 'quote'] },
  publication: { core: ['catalog', 'story'], extra: ['features', 'quote', 'gallery', 'marquee', 'faq'] },
  app: { core: ['features', 'process', 'features'], extra: ['story', 'pricing', 'faq', 'quote', 'marquee'] },
};

/** A different running order for every home page. */
export function suggestOutline(siteType: string, random: Random): SectionType[] {
  const { core, extra } = OUTLINES[siteType] ?? OUTLINES.company;
  const chosen = shuffle(random, extra).slice(0, 3);
  const middle = shuffle(random, [...core, ...chosen.filter((type) => type !== 'marquee')]);
  return [
    'hero',
    ...(chosen.includes('marquee') ? (['marquee'] as const) : []),
    ...middle,
    pick(random, ['cta', 'contact'] as const),
  ];
}
