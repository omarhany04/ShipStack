import { buildPalette, hexToOklch, isHexColor, type ToneTokens } from './color';
import { DIRECTION_IDS, DIRECTIONS, FONTS, type Motion } from './directions';
import { createRandom, pick, shuffle } from './random';
import type { BrandBrief, Corners, PaletteMode, SiteTheme } from './types';

const FALLBACK_COLORS = [
  '#1f5f4a', '#a3293d', '#1d4ed8', '#7a3e9d', '#c2410c', '#0f6b75', '#3f4a1f', '#be185d', '#8a6a1f', '#27272a',
];
const DARK_MODES: PaletteMode[] = ['night', 'deep'];
const CORNER_RADII: Record<Corners, { media: string; card: string; button: string; field: string }> = {
  sharp: { media: '0px', card: '0px', button: '0px', field: '0px' },
  soft: { media: '1rem', card: '1rem', button: '0.7rem', field: '0.6rem' },
  round: { media: '2rem', card: '1.75rem', button: '999px', field: '1rem' },
};
const CARD_STYLES = {
  plain: { border: '0px', shadow: 'none' },
  outline: { border: '1px', shadow: 'none' },
  bold: { border: '2px', shadow: 'none' },
  raised: { border: '0px', shadow: '0 1px 2px rgb(0 0 0 / 0.05), 0 18px 44px -18px rgb(0 0 0 / 0.16)' },
};

const MOTIONS: Record<Motion, { time: string; ease: string; shift: string; scale: string; clip: string }> = {
  rise: { time: '0.75s', ease: 'cubic-bezier(0.2, 0.7, 0.2, 1)', shift: '1.75rem', scale: '1', clip: 'inset(0)' },
  drift: { time: '1.15s', ease: 'cubic-bezier(0.25, 0.6, 0.3, 1)', shift: '0.6rem', scale: '1', clip: 'inset(0)' },
  slide: { time: '0.8s', ease: 'cubic-bezier(0.16, 1, 0.3, 1)', shift: '3rem', scale: '1', clip: 'inset(0 0 100% 0)' },
  snap: { time: '0.5s', ease: 'cubic-bezier(0.16, 1, 0.3, 1)', shift: '2.5rem', scale: '1', clip: 'inset(100% 0 0 0)' },
  pop: { time: '0.65s', ease: 'cubic-bezier(0.3, 1.35, 0.5, 1)', shift: '1.25rem', scale: '0.95', clip: 'inset(0)' },
  unveil: { time: '1.1s', ease: 'cubic-bezier(0.65, 0, 0.15, 1)', shift: '1rem', scale: '1', clip: 'inset(0 0 100% 0)' },
};
/** Quiet surface behind heroes that open with type instead of a photo. */
const BACKDROPS: Record<string, [image: string, size: string]> = {
  swiss: ['linear-gradient(to right, var(--line) 1px, transparent 1px)', 'calc(100% / 12) 100%'],
  signal: ['radial-gradient(60% 55% at 50% 0%, color-mix(in oklab, var(--accent-ink) 18%, transparent), transparent)', '100% 100%'],
  studio: ['radial-gradient(45% 60% at 85% 10%, color-mix(in oklab, var(--accent-ink) 22%, transparent), transparent), radial-gradient(40% 50% at 10% 90%, color-mix(in oklab, var(--accent-ink) 12%, transparent), transparent)', '100% 100%'],
  soft: ['radial-gradient(color-mix(in oklab, var(--accent-ink) 22%, transparent) 1.5px, transparent 1.5px)', '1.75rem 1.75rem'],
  coast: ['linear-gradient(to bottom, color-mix(in oklab, var(--accent-ink) 12%, transparent), transparent 70%)', '100% 100%'],
};

export function isArabicScript(language: string) {
  return /^(ar|fa|ur)\b/i.test(language);
}

export function isKnownDirection(id: unknown): id is string {
  return typeof id === 'string' && DIRECTION_IDS.includes(id);
}

/** Recent directions are skipped so two sites in a row never share the same look. */
export function createTheme(seed: number, brand: BrandBrief, recentDirections: string[] = []): SiteTheme {
  const random = createRandom(seed);
  const shortlist = brand.directions.filter(isKnownDirection);
  const pool = shortlist.length >= 2 ? shortlist : [...shortlist, ...shuffle(random, DIRECTION_IDS).slice(0, 4)];
  const fresh = pool.filter((id) => !recentDirections.includes(id));
  const direction = pick(random, fresh.length > 0 ? fresh : pool);
  const { modes, corners } = DIRECTIONS[direction];

  const background = isHexColor(brand.colors.background) ? brand.colors.background : undefined;
  const wantsDark = brand.colors.mode === 'dark';
  const matching = brand.colors.mode
    ? modes.filter((mode) => DARK_MODES.includes(mode) === wantsDark)
    : modes;
  const [headingFont, bodyFont] = pickFonts(direction, brand.language, random());

  return {
    seed,
    direction,
    mode: matching.length > 0 ? pick(random, matching) : wantsDark ? 'night' : 'white',
    primary: isHexColor(brand.colors.primary) ? brand.colors.primary : pick(random, FALLBACK_COLORS),
    ...(isHexColor(brand.colors.accent) ? { accent: brand.colors.accent } : {}),
    background,
    corners,
    headingFont,
    bodyFont,
  };
}

export function pickFonts(direction: string, language: string, position: number) {
  const { fonts, arabicFonts } = DIRECTIONS[direction];
  const pairs = isArabicScript(language) ? arabicFonts : fonts;
  return pairs[Math.floor(position * pairs.length) % pairs.length];
}

export function isDarkTheme(theme: SiteTheme) {
  return theme.background ? hexToOklch(theme.background).l <= 0.6 : DARK_MODES.includes(theme.mode);
}

function toBlock(selector: string, tokens: object) {
  return `${selector} {\n${Object.entries(tokens)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join('\n')}\n}`;
}

function toneBlock(name: string, tokens: ToneTokens) {
  return toBlock(`.tone-${name}`, tokens).replace(
    /\n}$/,
    '\n  background-color: var(--bg);\n  color: var(--ink);\n}'
  );
}

function getNearestWeight(font: string, weight: number) {
  const weights = FONTS[font]?.weights?.map(Number);
  return weights
    ? weights.reduce((best, entry) => (Math.abs(entry - weight) < Math.abs(best - weight) ? entry : best))
    : weight;
}

export function renderThemeCss(theme: SiteTheme, language: string) {
  const direction = DIRECTIONS[theme.direction];
  const palette = buildPalette(theme.mode, theme.primary, theme.background, theme.accent);
  const radii = CORNER_RADII[theme.corners];
  const card = CARD_STYLES[direction.card];
  const motion = MOTIONS[direction.motion];
  const [backdrop, backdropSize] = BACKDROPS[theme.direction] ?? ['none', 'auto'];
  const isArabic = isArabicScript(language);

  const root = toBlock(':root', {
    ...palette.base,
    'display-size': isArabic ? 'clamp(2.4rem, 5.2vw, 4.75rem)' : direction.size,
    'display-weight': String(getNearestWeight(theme.headingFont, isArabic ? Math.max(600, direction.weight) : direction.weight)),
    'heading-weight': String(getNearestWeight(theme.headingFont, isArabic ? 600 : direction.headingWeight)),
    'display-tracking': isArabic ? '0' : direction.tracking,
    'display-leading': String(isArabic ? 1.25 : direction.leading),
    'display-case': direction.uppercase && !isArabic ? 'uppercase' : 'none',
    'heading-size': direction.uppercase ? 'clamp(2.1rem, 4.4vw, 3.75rem)' : 'clamp(2rem, 3.8vw, 3.25rem)',
    'section-space': direction.space,
    'radius-media': radii.media,
    'radius-card': radii.card,
    'radius-button': radii.button,
    'radius-field': radii.field,
    'card-border': card.border,
    'card-shadow': card.shadow,
    'motion-time': motion.time,
    'motion-ease': motion.ease,
    'motion-shift': motion.shift,
    'motion-scale': motion.scale,
    'picture-clip': motion.clip,
    'picture-opacity': motion.clip === 'inset(0)' ? '0' : '1',
    backdrop,
    'backdrop-size': backdropSize,
  });
  const scheme = `html {\n  color-scheme: ${isDarkTheme(theme) ? 'dark' : 'light'};\n}`;
  const photo = toBlock('.hero-photo,\n.site-header-overlay', {
    ink: '#ffffff',
    soft: 'rgb(255 255 255 / 0.88)',
    line: 'rgb(255 255 255 / 0.32)',
    'accent-ink': '#ffffff',
    'btn-bg': '#ffffff',
    'btn-ink': '#141414',
  }).replace(/\n}$/, '\n  color: var(--ink);\n}');

  return [
    root,
    scheme,
    toneBlock('base', palette.base),
    toneBlock('tint', palette.tint),
    toneBlock('inverse', palette.inverse),
    toneBlock('accent', palette.accent),
    photo,
  ].join('\n\n');
}

export function renderFontSetup(theme: SiteTheme, language: string) {
  const subsets = isArabicScript(language) ? "['arabic', 'latin']" : "['latin', 'latin-ext']";
  const faces = [
    { name: 'headingFont', family: theme.headingFont, variable: '--font-heading' },
    { name: 'bodyFont', family: theme.bodyFont, variable: '--font-body' },
  ];
  const imports = [...new Set(faces.map((face) => face.family.replace(/ /g, '_')))].join(', ');
  const setup = faces
    .map(({ name, family, variable }) => {
      const weights = FONTS[family]?.weights;
      const weight = weights ? `\n  weight: [${weights.map((entry) => `'${entry}'`).join(', ')}],` : '';
      return `const ${name} = ${family.replace(/ /g, '_')}({\n  subsets: ${subsets},${weight}\n  display: 'swap',\n  variable: '${variable}',\n});`;
    })
    .join('\n\n');

  return { imports: `import { ${imports} } from 'next/font/google';`, setup };
}

/** Stylesheet address for the fonts of a theme, for pages that are shown without a build. */
export function getFontsUrl(theme: SiteTheme) {
  const families = [...new Set([theme.headingFont, theme.bodyFont])].map((family) => {
    const { weights, range } = FONTS[family] ?? {};
    const axis = weights ? weights.join(';') : range;
    return `family=${family.replace(/ /g, '+')}${axis ? `:wght@${axis}` : ''}`;
  });
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}
