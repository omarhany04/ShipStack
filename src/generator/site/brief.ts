import { hexToOklch, isHexColor } from './color';
import type { BrandBrief } from './types';

const OTHER_LANGUAGE = /\b(french|spanish|portuguese|german|italian|turkish|dutch|arabic|persian|farsi|urdu|russian|chinese|japanese|korean|hindi|greek|bilingual|multilingual)\b/i;
const ENGLISH_WORDS = /\b(the|with|and|for|website|site|called|our|we|in|of|app|shop|store|place)\b/gi;

/** A site in the wrong language is useless, so a clearly English or Arabic brief decides, not the model. */
export function getBriefLanguage(brief: string): 'en' | 'ar' | undefined {
  if (OTHER_LANGUAGE.test(brief) || /(فرنساوي|فرنسي|تركي|الماني|اسباني|ايطالي|لغتين)/.test(normalizeArabic(brief))) {
    return undefined;
  }
  const { language } = readBrief(brief);
  const isEnglish = new Set(brief.toLowerCase().match(ENGLISH_WORDS) ?? []).size >= 2;
  return language === 'ar' || isEnglish ? language : undefined;
}

/**
 * Facts that can be read from a brief without a model: the name, contact details, colours, and city.
 * They complete a plan when a model misses them, and they are all there is when no model answers.
 */
export interface BriefFacts {
  language: 'en' | 'ar';
  name?: string;
  city?: string;
  contact: BrandBrief['contact'];
  colors: BrandBrief['colors'];
}

const COLOR_WORDS: Array<[words: string, hex: string]> = [
  ['burgundy|maroon|wine red|نبيتي|عنابي', '#7b1e33'],
  ['navy|dark blue|midnight blue|كحلي|ازرق غامق|ازرق داكن', '#1e2f57'],
  ['sky blue|light blue|baby blue|سماوي|لبني|ازرق فاتح', '#2f86c5'],
  ['turquoise|teal|cyan|فيروزي|تركواز|تركوازي', '#0f766e'],
  ['emerald|dark green|forest green|زمردي|اخضر غامق|اخضر داكن', '#14532d'],
  ['olive|زيتي|زيتوني', '#5b6324'],
  ['mint|sage|نعناعي', '#4d8a74'],
  ['coral|salmon|مرجاني', '#d9573f'],
  ['gold|golden|ذهبي|دهبي', '#a67c1f'],
  ['purple|violet|lavender|بنفسجي|موف|ارجواني', '#6d3fa8'],
  ['pink|rose|وردي|زهري|بينك|بمبي', '#c2417c'],
  ['orange|برتقالي|اورنج', '#d9610f'],
  ['yellow|mustard|اصفر|صفراء', '#c99a06'],
  ['brown|chocolate|بني|بنيه', '#6f4323'],
  ['red|crimson|احمر|حمراء', '#b91c2b'],
  ['green|اخضر|خضراء', '#1f7a4d'],
  ['blue|ازرق|زرقاء', '#1d4ed8'],
];
const COLOR_CONTEXT =
  /colou?rs?|palette|theme|accent|tones?|shades?|branding|\b(in|with|using|use|deep|dark|light|bright|warm|soft|calm)\s*$|لون|الوان|باللون|درجات|ثيم/i;
const NEGATION = /\b(no|not|without|avoid|never|don'?t|except)\b[^.,;]{0,25}$|(^|\s)(بدون|من غير|مش|ليس|لا|بلاش)\s[^.،]{0,20}$/i;
/** A colour word that names a thing: red velvet, green tea, gold jewellery. */
const NOT_A_COLOR = /^\s*(velvet|tea|juice|wine|meat|cross|jewel|ring|bar\b|shop|store|market|house|energy|card)/i;
const COLOR_AFTER = /^\s*(colou?rs?|theme|website|site|design|palette|tones?|accents?|branding|look|style)\b/i;
const DARK_THEME = /\b(dark|black)\s+(theme|mode|background|website|site|design|look|style)\b|(ثيم|خلفيه|موقع|تصميم|وضع)\s+(\S+\s+)?(غامق|داكن|اسود|سوداء|داكنه)/i;
const LIGHT_THEME = /\b(light|white|bright)\s+(theme|mode|background|website|site|design|look)\b|(ثيم|خلفيه|موقع|تصميم|وضع)\s+(\S+\s+)?(فاتح|ابيض|بيضاء|فاتحه)/i;
const CITIES: Array<[pattern: string, en: string, ar: string]> = [
  ['cairo|القاهره', 'Cairo', 'القاهرة'], ['alexandria|الاسكندريه|اسكندريه', 'Alexandria', 'الإسكندرية'],
  ['giza|الجيزه', 'Giza', 'الجيزة'], ['mansoura|المنصوره', 'Mansoura', 'المنصورة'], ['tanta|طنطا', 'Tanta', 'طنطا'],
  ['zamalek|الزمالك', 'Zamalek', 'الزمالك'], ['maadi|المعادي', 'Maadi', 'المعادي'], ['hurghada|الغردقه', 'Hurghada', 'الغردقة'],
  ['luxor|الاقصر', 'Luxor', 'الأقصر'], ['aswan|اسوان', 'Aswan', 'أسوان'], ['riyadh|الرياض', 'Riyadh', 'الرياض'],
  ['jeddah|جده', 'Jeddah', 'جدة'], ['dubai|دبي', 'Dubai', 'دبي'], ['abu dhabi|ابو ظبي|ابوظبي', 'Abu Dhabi', 'أبوظبي'],
  ['doha|الدوحه', 'Doha', 'الدوحة'], ['kuwait|الكويت', 'Kuwait', 'الكويت'], ['amman|عمان', 'Amman', 'عمّان'],
  ['beirut|بيروت', 'Beirut', 'بيروت'], ['london|لندن', 'London', 'لندن'], ['paris|باريس', 'Paris', 'باريس'],
  ['new york|نيويورك', 'New York', 'نيويورك'], ['istanbul|اسطنبول', 'Istanbul', 'إسطنبول'],
];

/** One spelling for the letters that Arabic writers use interchangeably. */
export function normalizeArabic(text: string) {
  return text.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '');
}

/** Matches whole words in any script. \b only knows Latin letters. */
function findWord(words: string, text: string) {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:ال|بال|وال|و|ب)?(?:${words})(?![\\p{L}\\p{N}])`, 'iu').exec(text);
}

/** "navy and gold" is a palette even when the word colour is missing. */
function isPairedColor(after: string) {
  const next = after.match(/^\s*(?:and|&|,|و)\s*(\p{L}+)/iu)?.[1];
  return Boolean(next && COLOR_WORDS.some(([words]) => findWord(words, next)));
}

/** The colours a client names, in their order. The second one is used for details. */
function findColors(text: string): string[] {
  const codes = (text.match(/#[0-9a-f]{6}\b/gi) ?? []).filter(isHexColor).map((code) => code.toLowerCase());
  if (codes.length > 0) {
    return codes.slice(0, 2);
  }

  const found = COLOR_WORDS.flatMap(([words, color]) => {
    const match = findWord(words, text);
    if (!match) {
      return [];
    }
    const before = text.slice(Math.max(0, match.index - 40), match.index);
    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 24);
    const followsColor = /(?:\band|&|,|و)\s*$/iu.test(before + (/^و/.test(match[0]) ? 'و' : '')) &&
      COLOR_WORDS.some(([others]) => others !== words && findWord(others, before.slice(-24)));
    const isAboutColor = followsColor || COLOR_CONTEXT.test(before) || COLOR_CONTEXT.test(after) || COLOR_AFTER.test(after) || isPairedColor(after);
    return isAboutColor && !NOT_A_COLOR.test(after) && !NEGATION.test(before) ? [{ color, index: match.index, length: match[0].length }] : [];
  });
  // "dark blue" also contains "blue", so the longer match at a position wins.
  found.sort((left, right) => left.index - right.index || right.length - left.length);
  const [first, ...others] = found;
  const second = first && others.find((entry) => entry.index >= first.index + first.length && entry.color !== first.color);
  return [first?.color, second?.color].filter((color): color is string => Boolean(color));
}

function findName(text: string) {
  const quoted = text.match(/["“«]([^"”»]{2,40})["”»]/)?.[1];
  const latin = text.match(/\b(?:called|named|name is|brand(?: name)?(?: is)?:?)\s+((?:[A-Z0-9][\p{L}\p{N}'&.-]*)(?:\s+(?:[A-Z0-9&][\p{L}\p{N}'&.-]*|of|and|the)){0,3})/u)?.[1];
  const arabic = text.match(/(?:اسمه|اسمها|إسمه|إسمها|باسم|بإسم|بأسم|يسمى|تسمى)\s+([\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+)?)/u)?.[1];
  const arabicName = arabic?.replace(/\s+(?:في|فى|من|على|عن|و|مع|يقدم|تقدم|بيقدم|بتقدم|يبيع|تبيع|لون|باللون|عايز|محتاج).*$/u, '');
  return (quoted ?? latin ?? arabicName)?.trim().replace(/[.,،]+$/, '') || undefined;
}

export function readBrief(brief: string): BriefFacts {
  const normalized = normalizeArabic(brief);
  const arabicLetters = brief.match(/[\u0600-\u06FF]/g)?.length ?? 0;
  const latinLetters = brief.match(/[a-z]/gi)?.length ?? 0;
  const wantsEnglish = /\b(in english|english (site|website|language))\b|بالانجليزي|بالانجليزيه|انجليزي/i.test(normalized);
  const wantsArabic = /\b(in arabic|arabic (site|website|language))\b/i.test(brief);
  const language = wantsArabic || (arabicLetters > latinLetters && !wantsEnglish) ? 'ar' : 'en';
  const city = CITIES.find(([pattern]) => findWord(pattern, normalized));
  const phone = brief.match(/(?:\+|00)?\d[\d\s()-]{7,16}\d/)?.[0].trim();
  const whatsapp = normalized.match(/(?:whats\s?app|واتس(?:\s?اب)?)[^\d+\n]{0,14}((?:\+|00)?\d[\d\s()-]{7,16}\d)/i)?.[1].trim();
  const [color, accent] = findColors(normalized);
  const mode = DARK_THEME.test(normalized) ? 'dark' : LIGHT_THEME.test(normalized) ? 'light' : undefined;

  return {
    language,
    name: findName(brief),
    // The second form is what the optional details of the builder produce.
    city: city?.[language === 'ar' ? 2 : 1] ?? brief.match(/^It is in (.{2,60})\.$/m)?.[1],
    contact: {
      ...(brief.match(/[\w.+-]+@[\w-]+\.[\w.-]*\w/) ? { email: brief.match(/[\w.+-]+@[\w-]+\.[\w.-]*\w/)?.[0] } : {}),
      ...(phone ? { phone } : {}),
      ...(whatsapp ? { whatsapp } : {}),
    },
    colors: { ...(color ? { primary: color } : {}), ...(accent ? { accent } : {}), ...(mode ? { mode } : {}) },
  };
}

function getHueDistance(left: string, right: string) {
  const difference = Math.abs(hexToOklch(left).h - hexToOklch(right).h);
  return Math.min(difference, 360 - difference);
}

function toDigits(text: string) {
  return text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/\D/g, '');
}

/** Drops numbers, emails, and profiles that a model made up. Only what the client wrote may appear. */
function keepKnownContact(contact: BrandBrief['contact'], brief: string): BrandBrief['contact'] {
  const text = brief.toLowerCase();
  const digits = toDigits(brief);
  return Object.fromEntries(
    Object.entries(contact).filter(([key, value]) => {
      if (key === 'phone' || key === 'whatsapp') {
        return digits.includes(toDigits(value).slice(-9));
      }
      if (key === 'address' || key === 'hours') {
        return true;
      }
      const account = value.toLowerCase().split('/').filter(Boolean).pop()?.replace(/^@/, '') ?? '';
      return text.includes(account);
    })
  );
}

/** Models sometimes drift from a colour or a detail the client asked for. The client's words win. */
export function applyBriefFacts(brand: BrandBrief, brief: string): BrandBrief {
  const { colors, contact } = readBrief(brief);
  const drifted =
    colors.primary &&
    (!brand.colors.primary ||
      getHueDistance(colors.primary, brand.colors.primary) > 45 ||
      hexToOklch(brand.colors.primary).c < 0.04);
  return {
    ...brand,
    contact: { ...contact, ...keepKnownContact(brand.contact, brief) },
    colors: {
      ...brand.colors,
      ...(drifted ? { primary: colors.primary } : {}),
      ...(colors.accent && (!brand.colors.accent || getHueDistance(colors.accent, brand.colors.accent) > 45) ? { accent: colors.accent } : {}),
      ...(brand.colors.mode || !colors.mode ? {} : { mode: colors.mode }),
    },
  };
}
