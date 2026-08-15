import type { SiteContent } from '../../../site-kit/content/types';

export type {
  SectionItem,
  SectionTone,
  SectionType,
  SiteContent,
  SiteImage,
  SiteLabels,
  SiteLink,
  SitePage,
  SiteSection,
} from '../../../site-kit/content/types';

export const SITE_TYPES = [
  'store',
  'restaurant',
  'service',
  'portfolio',
  'company',
  'event',
  'publication',
  'app',
] as const;

export type SiteType = (typeof SITE_TYPES)[number];
export type PaletteMode = 'white' | 'paper' | 'tinted' | 'night' | 'deep';
export type Corners = 'sharp' | 'soft' | 'round';

/** Brand facts taken from the brief, before any page is written. */
export interface BrandBrief {
  displayName: string;
  tagline: string;
  language: string;
  photoSubject: string;
  contact: SiteContent['contact'];
  colors: { primary?: string; accent?: string; background?: string; mode?: 'light' | 'dark' };
  /** Design directions that suit the business, best first. */
  directions: string[];
}

export interface SiteTheme {
  seed: number;
  direction: string;
  mode: PaletteMode;
  primary: string;
  /** Second brand colour, such as the gold in "navy and gold". */
  accent?: string;
  background?: string;
  corners: Corners;
  headingFont: string;
  bodyFont: string;
}

export type SampleRecord = Record<string, string | number | boolean | null>;

export interface SiteSpec {
  version: 1;
  theme: SiteTheme;
  content: SiteContent;
  /** Starter records per model, used by the preview and the seed script. */
  samples: Record<string, SampleRecord[]>;
}

/** An image attached by the user. `path` is where it lives in the generated project. */
export interface UploadedImage {
  path: string;
  dataUrl: string;
}

export interface DescribedImage {
  /** Public URL inside the generated project. */
  src: string;
  description: string;
  role: 'logo' | 'photo' | 'reference';
  colors: string[];
}
