import type { Corners, PaletteMode, SiteContent } from './types';

export interface FontFace {
  /** Listed only for families that are not variable. */
  weights?: string[];
  /** Weight range of a variable family. */
  range?: string;
}

export const FONTS: Record<string, FontFace> = {
  'Alexandria': { range: '100..900' },
  'Amiri': { weights: ['400', '700'] },
  'Anton': { weights: ['400'] },
  'Archivo': { range: '100..900' },
  'Barlow': { weights: ['400', '500', '600', '700'] },
  'Barlow Condensed': { weights: ['500', '600', '700'] },
  'Big Shoulders Display': { range: '100..900' },
  'Bodoni Moda': { range: '400..900' },
  'Bricolage Grotesque': { range: '200..800' },
  'Cairo': { range: '200..1000' },
  'Changa': { range: '200..800' },
  'Cinzel': { range: '400..900' },
  'Cormorant': { range: '300..700' },
  'DM Sans': { range: '100..1000' },
  'EB Garamond': { range: '400..800' },
  'El Messiri': { range: '400..700' },
  'Familjen Grotesk': { range: '400..700' },
  'Figtree': { range: '300..900' },
  'Forum': { weights: ['400'] },
  'Fraunces': { range: '100..900' },
  'Gloock': { weights: ['400'] },
  'Hanken Grotesk': { range: '100..900' },
  'IBM Plex Sans': { weights: ['400', '500', '600', '700'] },
  'IBM Plex Sans Arabic': { weights: ['400', '500', '600', '700'] },
  'Instrument Sans': { range: '400..700' },
  'Instrument Serif': { weights: ['400'] },
  'Josefin Sans': { range: '100..700' },
  'Karla': { range: '200..800' },
  'Libre Franklin': { range: '100..900' },
  'Lora': { range: '400..700' },
  'Manrope': { range: '200..800' },
  'Marcellus': { weights: ['400'] },
  'Mulish': { range: '200..1000' },
  'Newsreader': { range: '200..800' },
  'Nunito Sans': { range: '200..1000' },
  'Onest': { range: '100..900' },
  'Outfit': { range: '100..900' },
  'Public Sans': { range: '100..900' },
  'Readex Pro': { range: '200..700' },
  'Red Hat Display': { range: '300..900' },
  'Red Hat Text': { range: '300..700' },
  'Rubik': { range: '300..900' },
  'Schibsted Grotesk': { range: '400..900' },
  'Sora': { range: '200..800' },
  'Source Sans 3': { range: '200..900' },
  'Source Serif 4': { range: '200..900' },
  'Space Grotesk': { range: '300..700' },
  'Syne': { range: '400..800' },
  'Tajawal': { weights: ['400', '500', '700', '800'] },
  'Unbounded': { range: '200..900' },
  'Work Sans': { range: '100..900' },
  'Young Serif': { weights: ['400'] },
};

/** How things move on a site: the pace, the distance, and how pictures appear. */
export type Motion = 'rise' | 'drift' | 'slide' | 'snap' | 'pop' | 'unveil';

export interface Direction {
  /** Told to the model, so it can shortlist directions that suit the business. */
  summary: string;
  fonts: Array<[heading: string, body: string]>;
  arabicFonts: Array<[heading: string, body: string]>;
  weight: number;
  headingWeight: number;
  tracking: string;
  leading: number;
  size: string;
  uppercase?: boolean;
  corners: Corners;
  card: 'plain' | 'outline' | 'raised' | 'bold';
  space: string;
  motion: Motion;
  modes: PaletteMode[];
  heroes: string[];
  headers: Array<SiteContent['header']>;
  footers: Array<SiteContent['footer']>;
}

const LARGE = 'clamp(2.75rem, 6.2vw, 5.75rem)';
const HUGE = 'clamp(3rem, 8.2vw, 7.5rem)';
const MEDIUM = 'clamp(2.5rem, 5vw, 4.5rem)';
const ROOMY = 'clamp(5rem, 10vw, 9rem)';
const REGULAR = 'clamp(4rem, 7.5vw, 7rem)';
const COMPACT = 'clamp(3.5rem, 6vw, 5.5rem)';

export const DIRECTIONS: Record<string, Direction> = {
  atelier: {
    summary: 'quiet luxury, thin elegant serif, generous space (fashion, jewellery, interiors, hotels)',
    fonts: [['Bodoni Moda', 'Mulish'], ['Cormorant', 'Figtree'], ['Forum', 'Work Sans']],
    arabicFonts: [['El Messiri', 'Tajawal'], ['Amiri', 'IBM Plex Sans Arabic']],
    weight: 400, headingWeight: 500, tracking: '-0.015em', leading: 1.02, size: LARGE,
    corners: 'sharp', card: 'plain', space: ROOMY,
    motion: 'unveil',
    modes: ['white', 'paper', 'deep'],
    heroes: ['fullbleed', 'split', 'editorial'], headers: ['centered', 'bar'], footers: ['columns', 'statement'],
  },
  gazette: {
    summary: 'magazine editorial, confident text serif (publications, food, culture, consulting)',
    fonts: [['Newsreader', 'Source Sans 3'], ['Source Serif 4', 'Public Sans'], ['Instrument Serif', 'Instrument Sans']],
    arabicFonts: [['Amiri', 'IBM Plex Sans Arabic'], ['El Messiri', 'IBM Plex Sans Arabic']],
    weight: 500, headingWeight: 600, tracking: '-0.025em', leading: 1, size: LARGE,
    corners: 'sharp', card: 'outline', space: REGULAR,
    motion: 'drift',
    modes: ['white', 'paper', 'tinted'],
    heroes: ['editorial', 'strip', 'split'], headers: ['centered', 'split'], footers: ['columns', 'compact'],
  },
  swiss: {
    summary: 'strict modernist grid, tight sans (architecture, studios, B2B, technology)',
    fonts: [['Schibsted Grotesk', 'Schibsted Grotesk'], ['Hanken Grotesk', 'Hanken Grotesk'], ['Archivo', 'Archivo']],
    arabicFonts: [['IBM Plex Sans Arabic', 'IBM Plex Sans Arabic'], ['Readex Pro', 'Readex Pro']],
    weight: 600, headingWeight: 600, tracking: '-0.035em', leading: 0.98, size: LARGE,
    corners: 'sharp', card: 'outline', space: REGULAR,
    motion: 'slide',
    modes: ['white', 'night'],
    heroes: ['strip', 'editorial', 'poster'], headers: ['bar', 'split'], footers: ['columns', 'statement'],
  },
  brut: {
    summary: 'loud poster energy, heavy uppercase, thick borders (streetwear, music, youth brands)',
    fonts: [['Archivo', 'Archivo'], ['Familjen Grotesk', 'Familjen Grotesk']],
    arabicFonts: [['Changa', 'Cairo'], ['Rubik', 'Rubik']],
    weight: 800, headingWeight: 700, tracking: '-0.035em', leading: 0.92, size: HUGE, uppercase: true,
    corners: 'sharp', card: 'bold', space: COMPACT,
    motion: 'snap',
    modes: ['white', 'tinted', 'night'],
    heroes: ['poster', 'strip', 'collage', 'reel'], headers: ['bar', 'split'], footers: ['statement'],
  },
  soft: {
    summary: 'friendly rounded shapes, warm and approachable (kids, pets, wellness, community)',
    fonts: [['Bricolage Grotesque', 'Nunito Sans'], ['Outfit', 'Outfit'], ['Rubik', 'Karla']],
    arabicFonts: [['Rubik', 'Rubik'], ['Readex Pro', 'Readex Pro']],
    weight: 600, headingWeight: 600, tracking: '-0.025em', leading: 1.03, size: LARGE,
    corners: 'round', card: 'plain', space: REGULAR,
    motion: 'pop',
    modes: ['tinted', 'white', 'paper'],
    heroes: ['collage', 'framed', 'centered', 'reel'], headers: ['pill', 'bar'], footers: ['columns', 'compact'],
  },
  noir: {
    summary: 'dark cinematic, dramatic photography (nightlife, cars, film, premium gyms, watches)',
    fonts: [['Syne', 'DM Sans'], ['Forum', 'Manrope'], ['Red Hat Display', 'Red Hat Text']],
    arabicFonts: [['Alexandria', 'Alexandria'], ['El Messiri', 'Cairo']],
    weight: 500, headingWeight: 600, tracking: '-0.02em', leading: 1, size: LARGE,
    corners: 'sharp', card: 'outline', space: ROOMY,
    motion: 'unveil',
    modes: ['night', 'deep'],
    heroes: ['fullbleed', 'framed', 'editorial'], headers: ['bar', 'centered'], footers: ['statement', 'compact'],
  },
  deco: {
    summary: 'geometric elegance, widely set capitals (cocktail bars, theatres, boutique hotels, events)',
    fonts: [['Josefin Sans', 'Josefin Sans'], ['Marcellus', 'Mulish']],
    arabicFonts: [['El Messiri', 'Tajawal'], ['Alexandria', 'Tajawal']],
    weight: 400, headingWeight: 600, tracking: '0.02em', leading: 1.08, size: MEDIUM, uppercase: true,
    corners: 'sharp', card: 'outline', space: ROOMY,
    motion: 'drift',
    modes: ['deep', 'paper', 'night'],
    heroes: ['framed', 'fullbleed', 'centered'], headers: ['centered', 'bar'], footers: ['columns', 'statement'],
  },
  botanic: {
    summary: 'natural and crafted, characterful soft serif (organic food, skincare, gardens, bakeries)',
    fonts: [['Fraunces', 'Karla'], ['Young Serif', 'Work Sans'], ['Gloock', 'Figtree']],
    arabicFonts: [['El Messiri', 'IBM Plex Sans Arabic'], ['Amiri', 'Tajawal']],
    weight: 400, headingWeight: 500, tracking: '-0.02em', leading: 1.04, size: LARGE,
    corners: 'soft', card: 'plain', space: REGULAR,
    motion: 'rise',
    modes: ['tinted', 'white', 'deep'],
    heroes: ['split', 'collage', 'centered', 'reel'], headers: ['bar', 'pill'], footers: ['columns', 'statement'],
  },
  kinetic: {
    summary: 'athletic condensed capitals, high energy (sports, gyms, events, automotive)',
    fonts: [['Anton', 'Barlow'], ['Big Shoulders Display', 'Barlow'], ['Barlow Condensed', 'Barlow']],
    arabicFonts: [['Changa', 'Cairo'], ['Cairo', 'Cairo']],
    weight: 700, headingWeight: 700, tracking: '-0.005em', leading: 0.94, size: 'clamp(3.25rem, 9vw, 8.5rem)', uppercase: true,
    corners: 'sharp', card: 'plain', space: COMPACT,
    motion: 'snap',
    modes: ['night', 'white', 'tinted'],
    heroes: ['fullbleed', 'poster', 'strip', 'reel'], headers: ['bar', 'split'], footers: ['statement', 'columns'],
  },
  civic: {
    summary: 'clear and trustworthy, highly legible sans (clinics, law, finance, education, public services)',
    fonts: [['Public Sans', 'Public Sans'], ['Libre Franklin', 'Libre Franklin'], ['IBM Plex Sans', 'IBM Plex Sans']],
    arabicFonts: [['IBM Plex Sans Arabic', 'IBM Plex Sans Arabic'], ['Cairo', 'Cairo']],
    weight: 700, headingWeight: 600, tracking: '-0.025em', leading: 1.05, size: MEDIUM,
    corners: 'soft', card: 'outline', space: REGULAR,
    motion: 'rise',
    modes: ['white', 'paper', 'tinted'],
    heroes: ['split', 'centered', 'editorial'], headers: ['split', 'bar'], footers: ['columns'],
  },
  studio: {
    summary: 'wide expressive sans, playful confidence (agencies, creators, photography, launches)',
    fonts: [['Unbounded', 'Onest'], ['Syne', 'Instrument Sans'], ['Sora', 'Sora']],
    arabicFonts: [['Alexandria', 'Alexandria'], ['Readex Pro', 'IBM Plex Sans Arabic']],
    weight: 600, headingWeight: 600, tracking: '-0.035em', leading: 1.04, size: 'clamp(2.35rem, 5.4vw, 5rem)',
    corners: 'soft', card: 'plain', space: REGULAR,
    motion: 'pop',
    modes: ['white', 'night', 'tinted'],
    heroes: ['strip', 'collage', 'poster', 'reel'], headers: ['pill', 'bar'], footers: ['statement'],
  },
  heritage: {
    summary: 'classical and established, engraved letterforms (law, wineries, estates, museums, fine dining)',
    fonts: [['Cinzel', 'EB Garamond'], ['Cormorant', 'Mulish'], ['EB Garamond', 'Source Sans 3']],
    arabicFonts: [['Amiri', 'Amiri'], ['El Messiri', 'IBM Plex Sans Arabic']],
    weight: 500, headingWeight: 600, tracking: '-0.01em', leading: 1.05, size: LARGE,
    corners: 'sharp', card: 'outline', space: ROOMY,
    motion: 'drift',
    modes: ['paper', 'deep', 'white'],
    heroes: ['fullbleed', 'centered', 'split'], headers: ['centered', 'split'], footers: ['columns'],
  },
  signal: {
    summary: 'crisp product design, precise neutral sans (software, startups, fintech, developer tools)',
    fonts: [['Onest', 'Onest'], ['Manrope', 'Manrope'], ['Space Grotesk', 'Instrument Sans'], ['Red Hat Display', 'Red Hat Text']],
    arabicFonts: [['Readex Pro', 'Readex Pro'], ['IBM Plex Sans Arabic', 'IBM Plex Sans Arabic']],
    weight: 600, headingWeight: 600, tracking: '-0.035em', leading: 1.03, size: MEDIUM,
    corners: 'soft', card: 'outline', space: REGULAR,
    motion: 'rise',
    modes: ['white', 'night', 'tinted'],
    heroes: ['centered', 'split', 'poster', 'reel'], headers: ['bar', 'pill'], footers: ['columns', 'compact'],
  },
  coast: {
    summary: 'airy and sunlit, relaxed serif with soft corners (travel, resorts, weddings, real estate)',
    fonts: [['Lora', 'Figtree'], ['Instrument Serif', 'DM Sans'], ['Marcellus', 'Nunito Sans']],
    arabicFonts: [['El Messiri', 'Cairo'], ['Amiri', 'Readex Pro']],
    weight: 400, headingWeight: 500, tracking: '-0.02em', leading: 1.04, size: LARGE,
    corners: 'soft', card: 'raised', space: ROOMY,
    motion: 'unveil',
    modes: ['white', 'tinted', 'paper'],
    heroes: ['framed', 'collage', 'fullbleed', 'reel'], headers: ['pill', 'centered'], footers: ['columns', 'statement'],
  },
};

export const DIRECTION_IDS = Object.keys(DIRECTIONS);
