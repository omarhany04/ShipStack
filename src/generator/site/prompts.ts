import type { Blueprint, BlueprintPage } from '@/validators/blueprint.validator';
import { DIRECTIONS } from './directions';
import { PHOTO_SUBJECTS } from './images';
import { INQUIRY_MODEL, type ResolvedModel } from './schema';
import { VARIANTS } from './sections';
import type { BrandBrief, DescribedImage, SectionType, SiteSection, SiteSpec } from './types';

const ICONS =
  'award bag bolt book calendar camera chart chat check clock code cup globe heart home layers leaf lock mail map phone scissors shield star sun tag tool truck users';

const SECTION_GUIDE = `SECTION TYPES. Every section is { "type", "title", "text", "photo"?, "items"?, "cta"?, "secondaryCta"? }.
- hero: opens every page. Home: title, text, cta, secondaryCta, photo, photos (3 different subjects), optional eyebrow with a plain fact such as the city. Inner page: title, text, photo.
- marquee: items [{title}] of 5-8 short words or phrases, no title.
- features: 3 or 6 items {title, text, icon, photo?, points?}. Give each item a photo and 3 points only when it deserves its own picture.
- catalog: products, dishes, services, projects, or articles. 6-9 items {title, text, value, tag, photo}. value is the price with currency, a duration, or a date. tag is a category shared by several items, 2-4 categories in total.
- gallery: photos [6 subjects].
- story: title, text with 2 paragraphs, photo, optional cta.
- process: 3 or 4 items {title, text} in the real order of steps, photo.
- pricing: 2-4 items {title, value, text, points, featured}, cta.
- faq: 4-7 items {title: question, text: answer}.
- quote: title holds one memorable statement in the brand's own voice, photo.
- stats: 3-4 items {title, value}. testimonials: items {title: person, tag: role, text}. team: items {title: person, tag: role, text}. Only with facts from the brief.
- cta: title, text, cta, photo.
- contact: title, text, items [{title}] with 3-5 reasons to get in touch, photo. Shows the contact form.
cta and secondaryCta are { "label": 2-4 words, "to": a route from the list or "contact" }.
icon is one of: ${ICONS}.`;

function describeUploads(uploads: DescribedImage[]) {
  return uploads.length > 0
    ? `CLIENT IMAGES. These are the client's own pictures. Use every photo at least once, the best one in the home hero, by writing its id as the photo value:
${uploads.map((image, index) => `- upload-${index + 1} (${image.role}): ${image.description}`).join('\n')}
A "logo" is placed in the header automatically. A "reference" shows the look the client wants, so do not place it on a page.`
    : '';
}

const PHOTO_GUIDE = `PHOTOS. A photo value is one subject copied from this list. Pick the closest match, vary them, and leave the photo out of an item when nothing on the list shows that very thing (no landscape for a building, no city view for a service). Products, dishes, rooms, and projects sell through pictures, so give each of them a photo whenever a subject fits:
${PHOTO_SUBJECTS.join(' | ')}`;

export function buildDirectionGuide(uploads: DescribedImage[], recentDirections: string[]) {
  const directions = Object.entries(DIRECTIONS)
    .filter(([id]) => !recentDirections.includes(id))
    .map(([id, direction]) => `- ${id}: ${direction.summary}`)
    .join('\n');
  const colors = [...new Set(uploads.flatMap((image) => image.colors))].slice(0, 6);
  return [
    `DESIGN DIRECTIONS (choose four ids that suit this brief):\n${directions}`,
    uploads.length > 0
      ? `CLIENT IMAGES:\n${uploads.map((image) => `- ${image.role}: ${image.description}`).join('\n')}\nMain colours in them: ${colors.join(', ')}. Base the primary colour on them unless the brief asks for something else.`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function describeBusiness(blueprint: Blueprint, brand: BrandBrief, brief: string) {
  const facts = Object.entries(brand.contact).map(([key, value]) => `${key}: ${value}`);
  return `CLIENT: ${brand.displayName}
WHAT THEY DO: ${blueprint.description}
ORIGINAL BRIEF: """${brief}"""
LANGUAGE OF ALL COPY: ${brand.language}
WHAT THE SITE HAS TO COVER (background for you, never section or card titles): ${blueprint.features.map((feature) => `${feature.name} (${feature.description})`).join('; ')}
CONTACT FACTS: ${facts.join('; ') || 'none supplied, so do not mention any'}`;
}

export function buildPagesPrompt(input: {
  blueprint: Blueprint;
  brand: BrandBrief;
  brief: string;
  pages: BlueprintPage[];
  allPages: BlueprintPage[];
  outline?: SectionType[];
  uploads: DescribedImage[];
}) {
  const { blueprint, brand, brief, pages, allPages, outline, uploads } = input;
  const isHome = Boolean(outline);
  const instructions = isHome
    ? `Write the home page. Suggested running order: ${outline?.join(', ')}. Change it where this business needs something else, but keep 8 or 9 sections. Whatever the business sells or offers (products, rooms, dishes, services, projects) appears as a catalog or as features with photos, and at least four sections carry photos. Also return "action", the site's main call to action, and "description", a search result summary under 155 characters.
Give each section except hero, marquee, and cta a "nav" value: a one or two word menu label.`
    : `Write these pages. Each has 3 to 5 sections, opens with a hero, and goes deeper than the home page: complete lists, real answers, and details. The contact page has a hero, a contact section, and a faq. A page that lists things (menu, shop, services, treatments, projects) must have a catalog with 9 items, each one a specific thing a customer can choose.
${pages.map((page) => `- ${page.route} "${page.name}": ${page.description}`).join('\n')}`;

  return `${describeBusiness(blueprint, brand, brief)}

ROUTES: ${allPages.map((page) => `${page.route} "${page.name}"`).join(', ')}

${instructions}

${SECTION_GUIDE}

${describeUploads(uploads)}

${PHOTO_GUIDE}

Return JSON: {${isHome ? ' "action": { "label": "", "to": "" },' : ''} "pages": [{ "route": "", "description": "under 155 characters", "sections": [] }] }`;
}

export function buildSamplesPrompt(blueprint: Blueprint, brand: BrandBrief, models: ResolvedModel[]) {
  const shapes = models
    .filter((model) => model.name !== INQUIRY_MODEL)
    .map((model) => {
      const fields = model.fields
        .filter((field) => field.type !== 'relation')
        .map((field) => `${field.name}: ${field.type === 'text' ? 'string' : field.type}`);
      return `- ${model.name} { ${fields.join(', ')} }`;
    });
  return `Write starter records for the private dashboard of ${brand.displayName}: ${blueprint.description}

Models:
${shapes.join('\n')}

Write 6 realistic, varied records per model with every field filled, text in the language "${brand.language}". Dates are ISO dates in ${new Date().getFullYear()}. Status, type, and category fields use 3 or 4 repeating values. Use example.com for email addresses.

Return JSON: { "records": { "ModelName": [ {} ] } }`;
}

function summarizeSection(section: SiteSection) {
  return {
    id: section.id,
    type: section.type,
    variant: section.variant,
    tone: section.tone,
    title: section.title,
    text: section.text,
    photo: section.image?.alt,
    items: section.items?.map(({ image, ...item }) => ({ ...item, photo: image?.alt })),
    cta: section.cta && { label: section.cta.label, to: section.cta.href },
    secondaryCta: section.secondaryCta && { label: section.secondaryCta.label, to: section.secondaryCta.href },
  };
}

export function buildEditPrompt(blueprint: Blueprint, spec: SiteSpec, request: string, uploads: DescribedImage[]) {
  const { content, theme } = spec;
  const current = {
    brand: { name: content.name, tagline: content.tagline, contact: content.contact, action: { label: content.action.label, to: content.action.href } },
    theme: {
      direction: theme.direction, mode: theme.mode, primary: theme.primary, accent: theme.accent, background: theme.background,
      corners: theme.corners, header: content.header, footer: content.footer,
    },
    pages: content.pages.map((page) => ({ route: page.route, name: page.name, sections: page.sections.map(summarizeSection) })),
    dataModels: blueprint.dataModels
      .filter((model) => model.name !== INQUIRY_MODEL)
      .map((model) => ({ name: model.name, label: model.label, fields: model.fields })),
  };

  return `CHANGE REQUEST FROM THE CLIENT:
"""
${request}
"""

CURRENT SITE:
${JSON.stringify(current)}

Return a patch with only the keys that change:
{
  "summary": "one sentence in the language of the request, saying what changed",
  "brand": { "name", "tagline", "contact": { "email", "phone", "address", "hours", "whatsapp", "instagram", "facebook", "tiktok", "linkedin": only what the client gives, profiles as full https addresses, "" to remove one }, "action": { "label", "to" } },
  "theme": { "direction", "mode": "white | paper | tinted | night | deep", "primary": "#rrggbb", "accent": "#rrggbb second colour or null", "background": "#rrggbb or null", "corners": "sharp | soft | round", "header": "bar | centered | pill | split", "footer": "columns | statement | compact" },
  "language": "ISO code, only when the client wants the whole site in another language. Then return every page fully rewritten.",
  "redesign": true only when the client wants a completely new look,
  "pages": [{ "route", "name", "description", "sections": [], "removeSections": ["section-id"] }],
  "removePages": ["/route"],
  "dataModels": [complete models to add or replace],
  "removeModels": ["ModelName"],
  "addRecords": { "ModelName": [records with values for the fields, only when the client gives real entries to store] }
}

How pages work:
- Include a page only when it changes or is new. Its "sections" is the complete new order of that page.
- An untouched section is just { "id": "its-id" }. A changed section is { "id", plus only the changed keys }. "items" always holds the complete new list.
- To delete a section, put its id in "removeSections". Sections you leave out of "sections" stay on the page. A new section has a "type" and no "id".
- To change a layout set "variant". Options: ${Object.entries(VARIANTS).map(([type, variants]) => `${type}: ${variants.join('/')}`).join('; ')}. "tone" is base, tint, inverse, or accent.
- To change a picture set "photo" to a new subject or to a client image id.
- A new page needs a hero and 2 to 4 more sections, with real, specific copy in ${content.language}.
Do every part of the request. When it is vague, such as "make it more premium", make a few deliberate improvements that fit it.

DIRECTIONS: ${Object.entries(DIRECTIONS).map(([id, direction]) => `${id} (${direction.summary})`).join('; ')}

${SECTION_GUIDE}

${describeUploads(uploads)}

${PHOTO_GUIDE}`;
}

export function buildImageAnalysisPrompt(count: number) {
  return `The client attached ${count} image${count === 1 ? '' : 's'}, in order. Return JSON:
{ "images": [{ "description": "what is visible, up to 20 words", "role": "logo | photo | reference", "colors": ["2-4 dominant colours as #rrggbb"] }] }
"photo" is any picture of a product, place, person, food, or object, also on a plain background. "logo" is only a flat graphic brand mark or wordmark. "reference" is only a screenshot or mockup of a website or app. Return exactly ${count} entries in the same order.`;
}
