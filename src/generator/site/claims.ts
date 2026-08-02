import { asList, type RawObject } from './parse';

/**
 * Models are told not to invent facts, but some still promise parking or a reply within a day.
 * A visitor would rely on these, so a sentence that makes one is dropped unless the client said it.
 */
const CLAIMS: RegExp[] = [
  /\bparking\b|(موقف|مواقف) (ال|لل)?سيار|ركن السيار/i,
  /\b(accept|work with|partner with|cover(ed|s)?)\b.{0,60}\b(insur\w+|providers)\b|(نقبل|نتعامل|نغطي).{0,40}(تأمين|التأمين)/i,
  /\b(repl(y|ies)|respond|response|process(ed)?|deliver(y|ed|s)?|ship(s|ped|ping)?|results?|ready|confirm(ed)?|answer)\b.{0,80}\b(within|in|takes?)\b.{0,25}\b(\d+|one|two|three|a)\b.{0,12}\b(hours?|days?|weeks?)\b/i,
  /\b(within|in)\s+(\d+|one|two|three)\b.{0,12}\b(hours?|business days?|working days?)\b|خلال\s+(\d+|[٠-٩]+|يوم واحد|يومين|ساعة|ساعات|ساعتين|أيام)/i,
  /\bsame[- ]day\b|في نفس اليوم/i,
  /\b(\d+|ten|twenty|thirty)\+?\s+years?\b.{0,25}\b(experience|business|practice|serving|expertise)\b|\b(since|founded in|established in)\s+(19|20)\d\d\b|سنوات? (من )?(ال)?خبرة|منذ (عام|سنة) ?[\d٠-٩]+|\b(years|decades) of (\w+ ){0,2}(\w+ )?(experience|expertise|practice|training)\b|تأسس/i,
  /\b(over|more than)\s+[\d,]+\+?\s+(\w+\s+)?(patients|clients|customers|projects|guests|members|families|students|companies)\b|أكثر من [\d٠-٩,]+ ?(عميل|مريض|مشروع)/i,
  /\b(award[- ]winning|awards?|top[- ]rated|5[- ]star|five[- ]star|number one|#1)\b|جائزة|جوائز|الأفضل تقييم/i,
  /\b(accredited|certified|licensed) (by|with|and insured)\b|\b(is|are) (fully )?(accredited|certified|licensed|insured)\b|حاصل(ة|ون|ين)? على (اعتماد|شهاد)/i,
  /\b(free|complimentary) (shipping|delivery|returns|parking|consultations?)\b|(شحن|توصيل|استشارة) مجاني/i,
  /\bmoney[- ]back\b|\blifetime warranty\b|\b\d+[- ]year warranty\b|ضمان (استرداد|مدى)/i,
  /\b24\/7\b|\baround the clock\b|على مدار الساعة/i,
  /\b(patient|client|customer|member) portal\b|بوابة (المرضى|العملاء)/i,
  /\b(time ?slots?|booking calendar|real[- ]time availability)\b|\bonline (booking|appointment|scheduling|reservation) (system|calendar|platform|tool)\b|\bconfirmation (e-?mail|text|sms)\b|نظام (الحجز|المواعيد)/i,
  /\bpdfs?\b|\bdownload(able)?\b.{0,20}\b(guides?|brochures?|handbooks?|forms?|checklists?)\b|(تحميل|تنزيل) (ال)?(دليل|كتيب|ملف)/i,
  /\bguarantee(d|s)?\b.{0,30}\b(results?|outcomes?|success)\b|\b(results?|outcomes?) (is |are )?guaranteed\b|ضمان (\S+ ){0,2}(ال)?(نتائج|نتيجة)/i,
  /\b(telehealth|telemedicine|virtual (visits?|consultations?|appointments?)|remote appointments?)\b|(استشار\S*|زيار\S*|كشف) (عن بعد|عن بُعد|أونلاين)/i,
];

/** Names that describe a part of the software, as in "Service Booking" or "Patient Resources". */
const SOFTWARE_NAME = /\b(booking|scheduling|directory|resources?|portal|system|management|dashboard|catalogu?e?|listings?|forms?|inquir(y|ies)|tracking|accounts?)\b/i;

/** Credentials used as adjectives can go without losing the sentence. */
const CREDENTIAL =
  /\b(an?\s+)?(?:board[- ]certified|award[- ]winning|fully[- ]licensed|internationally accredited|accredited)(?:,| and)?\s+(?!by\b|with\b)([\p{L}])/giu;
const CREDENTIAL_BEFORE_PERSON =
  /\b(an?\s+)?(?:certified|licensed)\s+(?=(?:\w+\s+)?(?:physician|doctor|dentist|surgeon|specialist|therapist|nurse|trainer|instructor|coach|technician|electrician|plumber|engineer|lawyer|accountant|professional|expert)s?\b)(\p{L})/giu;

function dropCredential(match: string, article: string | undefined, letter: string) {
  if (!article) {
    return /^\p{Lu}/u.test(match) ? letter.toUpperCase() : letter;
  }
  const fitting = /[aeiou]/i.test(letter) ? 'an ' : 'a ';
  return (/^A/.test(article) ? fitting.replace('a', 'A') : fitting) + letter;
}

function dropCredentials(text: string, source: string) {
  return /certified|licensed|accredited|award/i.test(source)
    ? text
    : text.replace(CREDENTIAL, dropCredential).replace(CREDENTIAL_BEFORE_PERSON, dropCredential);
}

/** Removes the promises from a text that `source`, everything the client said, does not back up. */
export function cleanClaims(text: string, source: string) {
  const claims = CLAIMS.filter((claim) => !claim.test(source));
  return dropCredentials(text, source)
    .split('\n')
    .map((paragraph) =>
      paragraph
        .split(/(?<=[.!?؟])\s+/)
        .filter((sentence) => !claims.some((claim) => claim.test(sentence)))
        .join(' ')
    )
    .filter((paragraph) => paragraph.trim())
    .join('\n');
}

const normalizeTitle = (title: unknown) => String(title ?? '').trim().toLowerCase();

/**
 * Cleans the sections a model wrote. `source` is everything the client said, and `planned` holds the
 * names of the features in the plan, which describe the software and not what the business offers.
 */
export function cleanSections(sections: RawObject[], source: string, planned: string[] = []): RawObject[] {
  const clean = (value: unknown) => (typeof value === 'string' ? cleanClaims(value, source) : value);
  const names = new Set(planned.filter((name) => SOFTWARE_NAME.test(name)).map(normalizeTitle));

  const cleaned = sections.map((section): RawObject => {
    const next: RawObject = { ...section };
    if (typeof section.title === 'string') {
      next.title = dropCredentials(section.title, source);
    }
    if ('text' in section) {
      next.text = clean(section.text);
    }
    if (!Array.isArray(section.items)) {
      return next;
    }
    const items = asList(section.items);
    // A card named after a part of the software says nothing about the business.
    const offers = items.filter((item) => !names.has(normalizeTitle(item.title)));
    const shown = section.type === 'features' && offers.length >= 2 ? offers : items;
    next.items = shown.flatMap((item): RawObject[] => {
      const text = clean(item.text);
      const title = clean(item.title);
      // The whole item is about something the client never said, such as "Same-day appointments".
      if (item.title && !title) {
        return [];
      }
      // A question without an answer is worse than no question.
      if (section.type === 'faq' && item.text && !text) {
        return [];
      }
      const points = Array.isArray(item.points) ? item.points.filter((point) => clean(point)) : undefined;
      const { value, ...rest } = item;
      return [
        {
          ...rest,
          ...('title' in item ? { title } : {}),
          ...(value !== undefined && clean(value) ? { value } : {}),
          ...('text' in item ? { text } : {}),
          ...(points ? { points } : {}),
        },
      ];
    });
    return next;
  });

  const echoesPlan = (section: RawObject) => {
    const items = asList(section.items);
    return section.type === 'features' && names.size > 0 && items.filter((item) => names.has(normalizeTitle(item.title))).length * 2 >= items.length;
  };
  const useful = cleaned.filter((section) => !echoesPlan(section));
  return useful.length >= 4 ? useful : cleaned;
}

/** People, reviews, and figures are only shown when the client supplied them. */
export function dropInventedFacts(sections: RawObject[], source: string): RawObject[] {
  const known = source.toLowerCase();
  const isKnown = (value: unknown) => Boolean(normalizeTitle(value)) && known.includes(normalizeTitle(value));
  return sections.flatMap((section): RawObject[] => {
    if (section.type !== 'team' && section.type !== 'testimonials' && section.type !== 'stats') {
      return [section];
    }
    const items = asList(section.items).filter((item) =>
      isKnown(section.type === 'stats' ? (item.value ?? item.title) : (item.title ?? item.name))
    );
    return items.length > 0 ? [{ ...section, items }] : [];
  });
}

/** Pages are written in parallel, so two of them can answer the same question. The first one keeps it. */
export function dropRepeatedQuestions<Page extends { sections: RawObject[] }>(pages: Page[]): Page[] {
  const asked = new Set<string>();
  return pages.map((page) => ({
    ...page,
    sections: page.sections.map((section) => {
      if (section.type !== 'faq') {
        return section;
      }
      const items = asList(section.items);
      const fresh = items.filter((item) => !asked.has(normalizeTitle(item.title)));
      items.forEach((item) => asked.add(normalizeTitle(item.title)));
      return { ...section, items: fresh };
    }),
  }));
}
