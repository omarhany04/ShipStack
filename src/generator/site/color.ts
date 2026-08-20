import type { PaletteMode } from './types';

interface Oklch {
  l: number;
  c: number;
  h: number;
}

export interface ToneTokens {
  bg: string;
  ink: string;
  soft: string;
  line: string;
  card: string;
  'accent-ink': string;
  'btn-bg': string;
  'btn-ink': string;
  'field-line': string;
}

const TEXT_CONTRAST = 4.6;
const SOFT_CONTRAST = 5.2;
const FIELD_CONTRAST = 3;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function toChannels(hex: string) {
  return [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
}

function toHex(channels: number[]) {
  return `#${channels
    .map((channel) => {
      const value = channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055;
      return Math.round(Math.min(1, Math.max(0, value)) * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
}

export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = toChannels(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bAxis),
    h: ((Math.atan2(bAxis, a) * 180) / Math.PI + 360) % 360,
  };
}

function toLinear({ l, c, h }: Oklch) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

/** Converts to sRGB, lowering chroma until the colour is displayable. */
export function oklchToHex(color: Oklch) {
  let chroma = color.c;
  let channels = toLinear(color);
  while (chroma > 0.001 && channels.some((value) => value < -0.0005 || value > 1.0005)) {
    chroma *= 0.94;
    channels = toLinear({ ...color, c: chroma });
  }
  return toHex(channels);
}

export function contrast(first: string, second: string) {
  const [a, b] = [first, second].map((hex) => {
    const [r, g, blue] = toChannels(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  });
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Moves lightness away from the background until the pair reaches the requested contrast. */
function ensureContrast(color: Oklch, background: string, minimum: number) {
  const direction = hexToOklch(background).l > 0.6 ? -1 : 1;
  let current = { ...color };
  let hex = oklchToHex(current);
  while (contrast(hex, background) < minimum && current.l > 0 && current.l < 1) {
    current = { ...current, l: Math.min(1, Math.max(0, current.l + direction * 0.015)) };
    hex = oklchToHex(current);
  }
  return hex;
}

function readableOn(background: string, hue: number) {
  const dark = oklchToHex({ l: 0.18, c: 0.02, h: hue });
  const light = oklchToHex({ l: 0.985, c: 0.005, h: hue });
  return contrast(dark, background) > contrast(light, background) ? dark : light;
}

function buildTone(background: Oklch, primary: Oklch, second?: Oklch): ToneTokens {
  const bg = oklchToHex(background);
  const isLight = background.l > 0.6;
  const hue = background.c > 0.008 ? background.h : primary.h;
  const tint = Math.min(0.035, background.c + 0.012);
  const ink = ensureContrast({ l: isLight ? 0.2 : 0.96, c: isLight ? 0.025 : 0.01, h: hue }, bg, 10);
  const accentInk = ensureContrast(second ?? primary, bg, TEXT_CONTRAST);

  // A button must stand out from the surface it sits on, not only from its own label.
  const button =
    [primary, second].flatMap((color) => (color ? [oklchToHex(color)] : [])).find((color) => contrast(color, bg) >= FIELD_CONTRAST) ?? ink;
  const buttonInk = readableOn(button, primary.h);
  const buttonBackground =
    contrast(button, buttonInk) >= TEXT_CONTRAST
      ? button
      : ensureContrast({ ...hexToOklch(button) }, buttonInk, TEXT_CONTRAST);

  return {
    bg,
    ink,
    soft: ensureContrast({ l: isLight ? 0.46 : 0.78, c: tint, h: hue }, bg, SOFT_CONTRAST),
    line: oklchToHex({ l: background.l + (isLight ? -0.1 : 0.13), c: tint, h: hue }),
    card: oklchToHex({
      l: isLight ? Math.min(1, background.l + (background.l > 0.985 ? -0.022 : 0.03)) : background.l + 0.045,
      c: background.c * 0.8,
      h: hue,
    }),
    'accent-ink': accentInk,
    'btn-bg': buttonBackground,
    'btn-ink': buttonInk,
    'field-line': ensureContrast({ l: isLight ? 0.66 : 0.55, c: tint, h: hue }, bg, FIELD_CONTRAST),
  };
}

const MODE_BACKGROUNDS: Record<PaletteMode, { l: number; c: number }> = {
  white: { l: 1, c: 0 },
  paper: { l: 0.972, c: 0.008 },
  tinted: { l: 0.935, c: 0.034 },
  night: { l: 0.165, c: 0.008 },
  deep: { l: 0.235, c: 0.05 },
};

/** The second colour marks details, and buttons wherever the main colour would disappear. */
export function buildPalette(mode: PaletteMode, primaryHex: string, backgroundHex?: string, secondHex?: string) {
  const second = secondHex ? hexToOklch(secondHex) : undefined;
  const primary = hexToOklch(primaryHex);
  const hue = primary.h;
  const isNeutral = primary.c < 0.02;
  const base = backgroundHex
    ? hexToOklch(backgroundHex)
    : { ...MODE_BACKGROUNDS[mode], c: isNeutral ? 0 : MODE_BACKGROUNDS[mode].c, h: hue };
  const isLight = base.l > 0.6;
  const surfaceChroma = isNeutral ? 0.002 : Math.max(base.c, 0.012);

  const tint = {
    l: isLight ? base.l - 0.035 : base.l + 0.04,
    c: Math.min(0.05, surfaceChroma * 1.5),
    h: base.c > 0.008 ? base.h : hue,
  };
  const inverse = isLight
    ? { l: 0.215, c: isNeutral ? 0 : 0.032, h: hue }
    : { l: 0.945, c: isNeutral ? 0 : 0.018, h: hue };
  // Very pale or very dark brand colours still need to read as a coloured band.
  const accent = { ...primary, l: Math.min(0.86, Math.max(0.36, primary.l)) };
  const accentSurface = ensureReadableSurface(accent);

  return {
    base: buildTone(base, primary, second),
    tint: buildTone(tint, primary, second),
    inverse: buildTone(inverse, primary, second),
    accent: buildAccentTone(accentSurface, second),
  };
}

/** Mid-tones carry neither black nor white text well, so push them to the nearer side. */
function ensureReadableSurface(color: Oklch) {
  let current = color;
  const direction = color.l > 0.66 ? 1 : -1;
  for (let step = 0; step < 30; step += 1) {
    const hex = oklchToHex(current);
    if (contrast(hex, readableOn(hex, color.h)) >= 6) {
      break;
    }
    current = { ...current, l: current.l + direction * 0.012 };
  }
  return current;
}

function buildAccentTone(surface: Oklch, second?: Oklch): ToneTokens {
  const bg = oklchToHex(surface);
  const ink = readableOn(bg, surface.h);
  const isLight = contrast(bg, '#000000') > contrast(bg, '#ffffff');
  const shift = isLight ? -1 : 1;
  const secondHex = second && oklchToHex(second);
  const button = secondHex && contrast(secondHex, bg) >= FIELD_CONTRAST ? secondHex : ink;
  const buttonInk = contrast(button, bg) >= TEXT_CONTRAST ? bg : readableOn(button, surface.h);
  return {
    bg,
    ink,
    soft: ensureContrast({ l: isLight ? 0.3 : 0.94, c: 0.03, h: surface.h }, bg, TEXT_CONTRAST),
    line: oklchToHex({ ...surface, l: surface.l + shift * 0.12 }),
    card: oklchToHex({ ...surface, l: surface.l + shift * 0.05 }),
    'accent-ink': ink,
    'btn-bg': button,
    'btn-ink': buttonInk,
    'field-line': ensureContrast({ ...surface, l: surface.l + shift * 0.2 }, bg, FIELD_CONTRAST),
  };
}
