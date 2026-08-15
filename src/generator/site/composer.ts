import type { Blueprint, BlueprintDataModel, BlueprintPage } from '@/validators/blueprint.validator';
import { normalizeArabic, readBrief } from './brief';
import { GENERAL_PACK, KINDS, PACKS, type KindCopy, type Pack, type PackCopy } from './packs';
import type { RawObject } from './parse';
import { createRandom, createSeed, pick, type Random } from './random';
import type { BrandBrief } from './types';

/** Writes a complete website from the ready-made industry copy, without asking any model. */

function split(entry: string) {
  return entry.split('|').map((part) => part.trim());
}

export function findPack(text: string): Pack {
  const source = `${text}\n${normalizeArabic(text)}`;
  const ranked = PACKS.map((pack) => ({ pack, score: source.match(new RegExp(pack.match.source, 'gi'))?.length ?? 0 }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score);
  return ranked[0]?.pack ?? GENERAL_PACK;
}

function getLanguage(language: string): 'en' | 'ar' | null {
  return language.startsWith('ar') ? 'ar' : language.startsWith('en') ? 'en' : null;
}

function buildModels(pack: Pack, language: 'en' | 'ar'): BlueprintDataModel[] {
  const isArabic = language === 'ar';
  const field = (name: string, en: string, ar: string, type: 'string' | 'number' | 'date' | 'boolean' = 'string', required = false) => ({
    name, type, required, label: isArabic ? ar : en,
  });
  const isCatalog = ['order', 'table'].includes(pack.kind);
  const main: BlueprintDataModel = {
    name: pack.model.name,
    label: pack.model[language],
    fields: isCatalog
      ? [
          field('name', 'Name', 'الاسم', 'string', true),
          field('category', 'Category', 'الفئة'),
          field('description', 'Description', 'الوصف'),
          field('price', 'Price', 'السعر', 'number'),
          field('available', 'Available', 'متاح', 'boolean'),
        ]
      : [
          field('title', 'Title', 'العنوان', 'string', true),
          field('client', 'Client', 'العميل'),
          field('date', 'Date', 'التاريخ', 'date'),
          field('status', 'Status', 'الحالة'),
          field('notes', 'Notes', 'ملاحظات'),
        ],
  };
  const customers: BlueprintDataModel = {
    name: 'Customer',
    label: isArabic ? 'العملاء' : 'Customers',
    fields: [
      field('name', 'Name', 'الاسم', 'string', true),
      field('phone', 'Phone', 'الهاتف'),
      field('email', 'Email', 'البريد الإلكتروني'),
      field('notes', 'Notes', 'ملاحظات'),
    ],
  };
  return [main, customers];
}

/** Plans a website from the brief alone. */
export function composePlan(brief: string): Blueprint & { brand: BrandBrief } {
  const facts = readBrief(brief);
  const pack = findPack(brief);
  const copy = pack[facts.language];
  const isArabic = facts.language === 'ar';
  const displayName = facts.name ?? pick(createRandom(createSeed()), copy.names);
  const latinName = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const pages: BlueprintPage[] = [
    { name: isArabic ? 'الرئيسية' : 'Home', route: '/', description: copy.description, components: [] },
    { name: copy.servicesPage, route: pack.route, description: copy.servicesTitle, components: [] },
    { name: isArabic ? 'من نحن' : 'About', route: '/about', description: copy.storyTitle, components: [] },
    { name: isArabic ? 'تواصل معنا' : 'Contact', route: '/contact', description: KINDS[facts.language][pack.kind].ctaText, components: [] },
  ];

  return {
    projectName: latinName || `${pack.id}-website`,
    description: copy.description,
    designNotes: '',
    siteType: pack.siteType,
    features: copy.services.map((service) => {
      const [name, description] = split(service);
      return { name, description, priority: 'core' as const };
    }),
    dataModels: buildModels(pack, facts.language),
    apiEndpoints: [],
    pages,
    techStack: { frontend: '', backend: '', database: '', auth: '' },
    brand: {
      displayName,
      tagline: copy.headline,
      language: facts.language,
      photoSubject: pack.photos[0],
      contact: facts.contact,
      colors: { primary: pack.primary, ...facts.colors },
      directions: pack.directions,
    },
  };
}

type PageRole = 'home' | 'services' | 'contact' | 'about' | 'other';

function getRole(page: BlueprintPage): PageRole {
  const text = `${page.route} ${page.name}`;
  if (page.route === '/') {
    return 'home';
  }
  if (/contact|visit|book|reserv|quote|appointment|order|تواصل|حجز|احجز/i.test(text)) {
    return 'contact';
  }
  if (/about|story|team|who|من نحن|عنا|قصت/i.test(text)) {
    return 'about';
  }
  return /service|treatment|menu|shop|product|collection|work|project|propert|stay|room|course|class|feature|practice|offer|bake|occasion|خدم|علاج|قائم|منتج|متجر|مشروع|أعمال|دور/i.test(text)
    ? 'services'
    : 'other';
}

interface Copy {
  pack: Pack;
  copy: PackCopy;
  kind: KindCopy;
  servicesRoute: string;
  city?: string;
}

function toItems(entries: string[], extra: (index: number) => RawObject = () => ({})) {
  return entries.map((entry, index): RawObject => {
    const [title, text, photo] = split(entry);
    return { title, text, ...(photo ? { photo } : {}), ...extra(index) };
  });
}

function buildSections(role: PageRole, page: BlueprintPage, content: Copy, random: Random): RawObject[] {
  const { pack, copy, kind, servicesRoute, city } = content;
  const [first, second = first, third = second, fourth = third] = pack.photos;
  const action = { label: kind.action, to: 'contact' };
  const more = { label: kind.secondary, to: servicesRoute };
  const steps = { type: 'process', title: kind.stepsTitle, items: toItems(kind.steps), photo: third };
  const questions = { type: 'faq', title: kind.faqTitle, items: toItems(kind.faqs) };
  const contact = { type: 'contact', title: kind.ctaTitle, text: kind.ctaText, items: kind.reasons.map((title) => ({ title })), photo: fourth };
  const services = { type: 'catalog', title: copy.servicesTitle, items: toItems(copy.services) };

  switch (role) {
    case 'home': {
      const optional = [
        { type: 'quote', title: copy.quote, photo: fourth },
        { type: 'gallery', photos: pack.photos },
        steps,
        questions,
      ];
      // Two optional sections change places, so two sites in the same industry are not twins.
      const skipped = Math.floor(random() * 2);
      return [
        { type: 'hero', eyebrow: city, title: copy.headline, text: copy.description, cta: action, secondaryCta: more, photo: first, photos: pack.photos },
        ...(random() < 0.5 ? [{ type: 'marquee', items: copy.services.map((service) => ({ title: split(service)[0] })) }] : []),
        { ...services, cta: more },
        { type: 'story', title: copy.storyTitle, text: copy.story, photo: second },
        ...optional.filter((_, index) => index !== skipped),
        { type: 'cta', title: kind.ctaTitle, text: kind.ctaText, cta: action, photo: third },
      ];
    }
    case 'services':
      return [
        { type: 'hero', title: copy.servicesTitle, text: copy.description, photo: second },
        services,
        steps,
        { type: 'cta', title: kind.ctaTitle, text: kind.ctaText, cta: action, photo: fourth },
      ];
    case 'contact':
      return [{ type: 'hero', title: page.name, text: kind.ctaText, photo: third }, { ...contact, text: undefined }, questions];
    case 'about':
      return [
        { type: 'hero', title: copy.storyTitle, text: copy.description, photo: second },
        { type: 'story', title: copy.quote, text: copy.story, photo: first },
        steps,
        { type: 'gallery', photos: pack.photos },
      ];
    default:
      return [
        { type: 'hero', title: page.name, text: page.description, photo: second },
        { type: 'features', title: copy.servicesTitle, items: toItems(copy.services, () => ({ icon: 'check' })), photo: first },
        questions,
      ];
  }
}

/** Sections for one page, or null when there is no ready-made copy in the language of the site. */
export function composePage(
  page: BlueprintPage,
  input: { brief: string; blueprint: Blueprint; brand: BrandBrief; random: Random }
): RawObject[] | null {
  const language = getLanguage(input.brand.language);
  if (!language) {
    return null;
  }
  const pack = findPack(`${input.brief} ${input.blueprint.description}`);
  const servicesRoute = input.blueprint.pages.find((entry) => getRole(entry) === 'services')?.route ?? '/';
  // Features planned for this client say more than the general list for the industry.
  const planned = input.blueprint.features.filter((feature) => feature.description.length > 20);
  const base = pack[language];
  const copy =
    planned.length >= 3
      ? {
          ...base,
          services: planned.slice(0, 6).map((feature, index) => {
            const known = base.services.find((service) => split(service)[0] === feature.name);
            return known ?? `${feature.name} | ${feature.description} | ${pack.photos[index % pack.photos.length]}`;
          }),
        }
      : base;

  return buildSections(
    getRole(page),
    page,
    { pack, copy, kind: KINDS[language][pack.kind], servicesRoute, city: readBrief(input.brief).city },
    input.random
  );
}

const STATUSES = { en: ['New', 'In progress', 'Done'], ar: ['جديد', 'قيد التنفيذ', 'مكتمل'] };

/** Starter records for the dashboard, taken from the same copy the pages use. */
export function composeSamples(blueprint: Blueprint, brand: BrandBrief): Record<string, RawObject[]> {
  const language = getLanguage(brand.language) ?? 'en';
  const names = blueprint.features.map((feature) => feature);
  const day = 24 * 60 * 60 * 1000;

  return Object.fromEntries(
    blueprint.dataModels.map((model) => [
      model.name,
      names.slice(0, 6).map((feature, index) =>
        Object.fromEntries(
          model.fields.flatMap((field): Array<[string, unknown]> => {
            const isPerson = /customer|client|patient|member|guest|student/i.test(model.name);
            switch (field.type) {
              case 'number':
                return [[field.name, (index + 1) * 50]];
              case 'boolean':
                return [[field.name, index % 4 !== 3]];
              case 'date':
                return [[field.name, new Date(Date.now() + (index - 2) * day).toISOString()]];
              case 'relation':
                return [];
              default:
                if (/email/i.test(field.name)) {
                  return [[field.name, `customer${index + 1}@example.com`]];
                }
                if (/phone|mobile/i.test(field.name)) {
                  return [[field.name, `000-000-000${index + 1}`]];
                }
                if (/status|stage/i.test(field.name)) {
                  return [[field.name, STATUSES[language][index % 3]]];
                }
                if (/description|notes|summary|details/i.test(field.name)) {
                  return [[field.name, isPerson ? '' : feature.description]];
                }
                if (/client|customer|patient/i.test(field.name) || (isPerson && /name|title/i.test(field.name))) {
                  return [[field.name, `${language === 'ar' ? 'عميل تجريبي' : 'Sample customer'} ${index + 1}`]];
                }
                return [[field.name, feature.name]];
            }
          })
        )
      ),
    ])
  );
}
