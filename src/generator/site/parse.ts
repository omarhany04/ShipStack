import { isHexColor } from './color';
import { FONTS } from './directions';
import { getLabels } from './labels';
import { MAX_CLIENT_RECORDS } from './schema';
import { isKnownDirection } from './theme';
import type {
  BrandBrief,
  SampleRecord,
  SectionItem,
  SectionTone,
  SectionType,
  SiteContent,
  SiteImage,
  SiteLink,
  SitePage,
  SiteSection,
  SiteSpec,
} from './types';

export type RawObject = Record<string, unknown>;

export const SECTION_TYPES: SectionType[] = [
  'hero', 'marquee', 'features', 'gallery', 'catalog', 'story', 'stats', 'quote',
  'testimonials', 'pricing', 'process', 'team', 'faq', 'cta', 'contact',
];
const TONES: SectionTone[] = ['base', 'tint', 'inverse', 'accent'];
const HEADERS: Array<SiteContent['header']> = ['bar', 'centered', 'pill', 'split'];
const FOOTERS: Array<SiteContent['footer']> = ['columns', 'statement', 'compact'];

export function asObject(value: unknown): RawObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as RawObject) : {};
}

export function asList(value: unknown): RawObject[] {
  return Array.isArray(value) ? value.filter((entry) => entry && typeof entry === 'object').map(asObject) : [];
}

export function cleanText(value: unknown, maxLength = 600): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return undefined;
  }
  const text = String(value)
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
  return text ? text.slice(0, maxLength) : undefined;
}

export function oneOf<T extends string>(value: unknown, options: readonly T[]): T | undefined {
  return options.find((option) => option === value);
}

function isSafeHref(href: string) {
  return /^(\/(?!\/)|#|https:\/\/|mailto:|tel:)/i.test(href);
}

/** Drops undefined values, so merging a partial edit never erases existing content. */
export function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}

function parseImage(value: unknown): SiteImage | undefined {
  const raw = asObject(value);
  const src = typeof raw.src === 'string' ? raw.src : '';
  const isAllowed = /^https:\/\/images\.unsplash\.com\/photo-[\w-]+(\?[\w=&%.-]*)?$/.test(src) || /^\/images\/[\w.-]+$/.test(src);
  return isAllowed ? { src, alt: cleanText(raw.alt, 200) ?? '' } : undefined;
}

export function parseLink(value: unknown): SiteLink | undefined {
  const raw = asObject(value);
  const label = cleanText(raw.label, 60);
  const href = cleanText(raw.href, 300);
  return label && href && isSafeHref(href) ? { label, href } : undefined;
}

export function parseItem(raw: RawObject): SectionItem | null {
  const title = cleanText(raw.title ?? raw.name, 160);
  if (!title) {
    return null;
  }
  const points = Array.isArray(raw.points)
    ? raw.points.map((point) => cleanText(point, 160)).filter((point): point is string => Boolean(point))
    : [];
  return compact<SectionItem>({
    title,
    text: cleanText(raw.text ?? raw.description, 700),
    value: cleanText(raw.value ?? raw.price, 40),
    tag: cleanText(raw.tag ?? raw.role, 80),
    icon: cleanText(raw.icon, 20),
    points: points.length > 0 ? points.slice(0, 8) : undefined,
    image: parseImage(raw.image),
    featured: raw.featured === true ? true : undefined,
  });
}

function parseSection(raw: RawObject): SiteSection | null {
  const type = oneOf(raw.type, SECTION_TYPES);
  const id = cleanText(raw.id, 60);
  if (!type || !id) {
    return null;
  }
  const items = asList(raw.items).map(parseItem).filter((item): item is SectionItem => item !== null);
  const images = asList(raw.images).map(parseImage).filter((image): image is SiteImage => Boolean(image));
  return compact<SiteSection>({
    id,
    type,
    variant: cleanText(raw.variant, 30) ?? '',
    tone: oneOf(raw.tone, TONES) ?? 'base',
    eyebrow: cleanText(raw.eyebrow, 80),
    title: cleanText(raw.title, 240),
    text: cleanText(raw.text, 2400),
    image: parseImage(raw.image),
    images: images.length > 0 ? images : undefined,
    items: items.length > 0 ? items : undefined,
    cta: parseLink(raw.cta),
    secondaryCta: parseLink(raw.secondaryCta),
  });
}

const PROFILE_KEYS = ['instagram', 'facebook', 'tiktok', 'linkedin'] as const;

export function parseContact(value: unknown): SiteContent['contact'] {
  const raw = asObject(value);
  const email = cleanText(raw.email, 120);
  const profiles = PROFILE_KEYS.map((key) => {
    const url = cleanText(raw[key], 200);
    return [key, url && /^https:\/\/[\w-]+(\.[\w-]+)+\/\S+$/i.test(url) ? url : undefined];
  });
  return compact({
    email: email?.includes('@') ? email : undefined,
    phone: cleanText(raw.phone, 40),
    address: cleanText(raw.address, 200),
    hours: cleanText(raw.hours, 160),
    whatsapp: cleanText(raw.whatsapp, 40),
    ...(Object.fromEntries(profiles) as SiteContent['contact']),
  });
}

export function parseBrandBrief(value: unknown): BrandBrief | undefined {
  const raw = asObject(value);
  const displayName = cleanText(raw.displayName, 60);
  if (!displayName) {
    return undefined;
  }
  const colors = asObject(raw.colors);
  return {
    displayName,
    tagline: cleanText(raw.tagline, 140) ?? displayName,
    language: /^[a-z]{2}(-[A-Z]{2})?$/.test(String(raw.language)) ? String(raw.language) : 'en',
    photoSubject: cleanText(raw.photoSubject, 100) ?? 'office workspace',
    contact: parseContact(raw.contact),
    colors: compact({
      primary: isHexColor(colors.primary) ? colors.primary : undefined,
      accent: isHexColor(colors.accent) ? colors.accent : undefined,
      background: isHexColor(colors.background) ? colors.background : undefined,
      mode: oneOf(colors.mode, ['light', 'dark'] as const),
    }),
    directions: Array.isArray(raw.directions) ? raw.directions.filter(isKnownDirection).slice(0, 5) : [],
  };
}

function parseSamples(value: unknown) {
  return Object.fromEntries(
    Object.entries(asObject(value)).map(([model, rows]) => [
      model,
      asList(rows)
        .slice(0, MAX_CLIENT_RECORDS)
        .map(
          (row) =>
            Object.fromEntries(
              Object.entries(row).filter(([, entry]) => entry === null || ['string', 'number', 'boolean'].includes(typeof entry))
            ) as SampleRecord
        ),
    ])
  );
}

/** The browser sends the stored design back with every edit, so it is checked like any other input. */
export function parseSiteSpec(value: unknown): SiteSpec | undefined {
  const raw = asObject(value);
  const theme = asObject(raw.theme);
  const content = asObject(raw.content);
  const name = cleanText(content.name, 60);
  const action = parseLink(content.action);
  const mode = oneOf(theme.mode, ['white', 'paper', 'tinted', 'night', 'deep'] as const);
  const corners = oneOf(theme.corners, ['sharp', 'soft', 'round'] as const);
  const headingFont = oneOf(theme.headingFont, Object.keys(FONTS));
  const bodyFont = oneOf(theme.bodyFont, Object.keys(FONTS));
  const pages = asList(content.pages).flatMap((page): SitePage[] => {
    const route = cleanText(page.route, 200);
    const sections = asList(page.sections).map(parseSection).filter((section): section is SiteSection => section !== null);
    return route?.startsWith('/') && sections.length > 0
      ? [{ route, name: cleanText(page.name, 80) ?? route, description: cleanText(page.description, 300) ?? '', sections }]
      : [];
  });

  if (
    raw.version !== 1 || !name || !action || !mode || !corners || !headingFont || !bodyFont ||
    !isKnownDirection(theme.direction) || !isHexColor(theme.primary) || !pages.some((page) => page.route === '/')
  ) {
    return undefined;
  }

  const language = cleanText(content.language, 10) ?? 'en';
  const links = (entries: unknown) => asList(entries).map(parseLink).filter((link): link is SiteLink => Boolean(link));

  return {
    version: 1,
    theme: compact({
      seed: Number(theme.seed) || 1,
      direction: theme.direction,
      mode,
      primary: theme.primary,
      accent: isHexColor(theme.accent) ? theme.accent : undefined,
      background: isHexColor(theme.background) ? theme.background : undefined,
      corners,
      headingFont,
      bodyFont,
    }),
    content: compact<SiteContent>({
      name,
      tagline: cleanText(content.tagline, 140) ?? name,
      description: cleanText(content.description, 400) ?? '',
      language,
      direction: content.direction === 'rtl' ? 'rtl' : 'ltr',
      logo: parseImage(content.logo),
      contact: parseContact(content.contact),
      header: oneOf(content.header, HEADERS) ?? 'bar',
      footer: oneOf(content.footer, FOOTERS) ?? 'columns',
      commerce: content.commerce === true,
      navigation: links(content.navigation),
      workspaceLinks: links(content.workspaceLinks),
      action,
      labels: getLabels(language),
      pages,
    }),
    samples: parseSamples(raw.samples),
  };
}
