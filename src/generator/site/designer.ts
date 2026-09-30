import { aiLogger } from '@/ai/logger';
import { aiOrchestrator } from '@/ai/orchestrator';
import { getSystemPrompt } from '@/ai/prompts';
import { type AIImageInput, AITask } from '@/ai/types';
import { normalizeGeneratedRoute } from '@/lib/generated-route';
import { validateBlueprint, type Blueprint, type BlueprintPage } from '@/validators/blueprint.validator';
import { cleanClaims, cleanSections, dropInventedFacts, dropRepeatedQuestions } from './claims';
import { isHexColor } from './color';
import { composePage, composeSamples } from './composer';
import { DIRECTIONS } from './directions';
import { getUnfittingGender, PhotoPicker } from './images';
import { getLabels } from './labels';
import { asList, asObject, cleanText, compact, oneOf, parseContact, type RawObject } from './parse';
import { buildEditPrompt, buildImageAnalysisPrompt, buildPagesPrompt, buildSamplesPrompt } from './prompts';
import { createRandom, createSeed, pick } from './random';
import {
  cleanSamples,
  fitRecords,
  completeBlueprint,
  DASHBOARD_ROUTE,
  humanize,
  INQUIRY_MODEL,
  isPublicPage,
  isWorkspaceRoute,
  resolveModels,
  type ResolvedModel,
} from './schema';
import {
  assignTones,
  buildSection,
  getProblem,
  mergeSection,
  resolveLink,
  restyleSection,
  suggestOutline,
  type SectionContext,
} from './sections';
import { createTheme, isArabicScript, isKnownDirection, pickFonts } from './theme';
import type {
  BrandBrief,
  DescribedImage,
  SiteContent,
  SiteImage,
  SitePage,
  SiteSection,
  SiteSpec,
  SiteTheme,
  UploadedImage,
} from './types';

const PAGES_PER_REQUEST = 3;
/** After this long, ready-made copy is worth more to the client than a further wait. */
const PAGES_DEADLINE_MS = 75_000;
const SAMPLES_DEADLINE_MS = 40_000;
const MIN_HOME_SECTIONS = 6;
const MIN_PAGE_SECTIONS = 2;
const MAX_NAVIGATION_LINKS = 5;

export interface DesignOptions {
  brief: string;
  uploads?: DescribedImage[];
  /** Directions of the user's latest sites, which are skipped for variety. */
  recentDirections?: string[];
  /** Skips the models and fills every page with ready-made copy. */
  isOffline?: boolean;
  /** The same seed gives the same theme, so a first draft and the finished site match. */
  seed?: number;
}

export interface DesignResult {
  blueprint: Blueprint;
  warnings: string[];
}

export interface EditResult extends DesignResult {
  summary: string;
  provider: string;
}

interface RawPage {
  route: string;
  description?: string;
  name?: string;
  sections: RawObject[];
  removeSections?: string[];
}

async function requestJson(
  task: AITask,
  prompt: string,
  options: { maxTokens: number; temperature: number; deadlineMs?: number; validate?: (parsed: unknown) => string | null; images?: AIImageInput[] }
) {
  const response = await aiOrchestrator.execute({
    task,
    prompt,
    systemPrompt: getSystemPrompt(task),
    expectJson: true,
    useCache: false,
    ...options,
  });
  return { data: asObject(response.parsed), provider: `${response.provider}/${response.model}` };
}

function toAIImage({ dataUrl }: UploadedImage): AIImageInput {
  const [header, data] = dataUrl.split(',');
  return { mimeType: header.slice(5, header.indexOf(';')), data };
}

export function getPublicImageUrl(path: string) {
  return `/${path.replace(/^public\//, '')}`;
}

/** Looks at the attached images. If no vision model answers, they are still used as photos. */
export async function describeUploads(uploads: UploadedImage[]): Promise<DescribedImage[]> {
  if (uploads.length === 0) {
    return [];
  }

  let entries: RawObject[] = [];
  try {
    const { data } = await requestJson(AITask.IMAGE_ANALYSIS, buildImageAnalysisPrompt(uploads.length), {
      maxTokens: 2000,
      temperature: 0.2,
      images: uploads.map(toAIImage),
      validate: (parsed) => (asList(asObject(parsed).images).length === uploads.length ? null : 'wrong number of images'),
    });
    entries = asList(data.images);
  } catch (error) {
    aiLogger.warn('Attached images could not be analysed', undefined, AITask.IMAGE_ANALYSIS, {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }

  const images = uploads.map((upload, index): DescribedImage => ({
    src: getPublicImageUrl(upload.path),
    description: cleanText(entries[index]?.description, 200) ?? `Client photo ${index + 1}`,
    role: oneOf(entries[index]?.role, ['logo', 'photo', 'reference'] as const) ?? 'photo',
    colors: Array.isArray(entries[index]?.colors) ? (entries[index].colors as unknown[]).filter(isHexColor) : [],
  }));
  aiLogger.info('Attached images analysed', undefined, AITask.IMAGE_ANALYSIS, { roles: images.map((image) => image.role) });
  return images;
}

function parseRawPages(data: RawObject): RawPage[] {
  return asList(data.pages).map((page) => ({
    route: normalizeGeneratedRoute(cleanText(page.route, 200)),
    name: cleanText(page.name, 60),
    description: cleanText(page.description, 200),
    sections: asList(page.sections),
    removeSections: (Array.isArray(page.removeSections) ? page.removeSections : []).map(String),
  }));
}

function usesUploads(value: unknown, uploads: DescribedImage[]) {
  return !uploads.some((image) => image.role === 'photo') || JSON.stringify(value).includes('upload-');
}

function checkPages(
  parsed: unknown,
  routes: string[],
  minimumSections: number,
  clean: (sections: RawObject[]) => RawObject[]
) {
  const pages = parseRawPages(asObject(parsed)).map((page) => ({ ...page, sections: clean(page.sections) }));
  for (const route of routes) {
    const sections = pages.find((page) => page.route === route)?.sections ?? [];
    const usable = sections.filter((section) => getProblem(section) === null).length;
    const hasContent = sections.some(
      (section) => section.type !== 'hero' && section.type !== 'cta' && getProblem(section) === null
    );
    if (usable < minimumSections || !hasContent) {
      const problem = sections.map(getProblem).find(Boolean);
      return `${route} has ${usable} usable sections${problem ? ` (${problem})` : ''}`;
    }
  }
  return null;
}

function getContactHref(routes: string[]) {
  return routes.find((route) => /contact|visit|book|reserv|quote/i.test(route)) ?? '/#contact';
}

function buildFallbackSections(page: BlueprintPage, blueprint: Blueprint, brand: BrandBrief): RawObject[] {
  const isHome = page.route === '/';
  const hero = {
    type: 'hero',
    title: isHome ? brand.tagline : page.name,
    text: isHome ? blueprint.description : page.description,
    photo: brand.photoSubject,
  };
  const features = {
    type: 'features',
    title: isHome ? brand.displayName : page.name,
    items: blueprint.features.slice(0, 6).map((feature) => ({ title: feature.name, text: feature.description, icon: 'check' })),
  };
  return isHome || !/contact/i.test(page.route) ? [hero, features] : [hero];
}

function buildPage(raw: RawPage, page: BlueprintPage, context: SectionContext, needsContact: boolean): SitePage {
  const labels = getLabels(context.language);
  const isHome = page.route === '/';
  const rawSections = [...raw.sections.filter((section, index) => section.type !== 'hero' || index === 0)];
  if (rawSections[0]?.type !== 'hero') {
    rawSections.unshift({ type: 'hero', title: page.name, text: raw.description ?? page.description, photo: context.photoSubject });
  }
  if (needsContact && !rawSections.some((section) => section.type === 'contact')) {
    rawSections.push({ type: 'contact', title: isHome ? labels.send : page.name });
  }

  const ids = new Set<string>();
  const sections = rawSections.flatMap((section): SiteSection[] => {
    const id = createSectionId(String(section.type), ids);
    const built = buildSection(section, id, !isHome, context);
    if (built) {
      ids.add(id);
    }
    return built ? [built] : [];
  });
  assignTones(sections, context.random);

  return { route: page.route, name: page.name, description: raw.description ?? page.description, sections };
}

function createSectionId(type: string, taken: Set<string>) {
  let id = type;
  for (let index = 2; taken.has(id); index += 1) {
    id = `${type}-${index}`;
  }
  return id;
}

function buildNavigation(pages: SitePage[], homeSections: RawObject[] = []) {
  const inner = pages.filter((page) => page.route !== '/').map((page) => ({ label: page.name, href: page.route }));
  if (inner.length >= 2) {
    return inner.slice(0, MAX_NAVIGATION_LINKS);
  }

  // A one-page site navigates between its sections instead.
  const home = pages.find((page) => page.route === '/');
  const anchors = homeSections.flatMap((raw) => {
    const label = cleanText(raw.nav, 24);
    const target = home?.sections.find((section) => section.title === cleanText(raw.title, 240));
    return label && target && target.type !== 'hero' ? [{ label, href: `/#${target.id}` }] : [];
  });
  return [...anchors, ...inner].slice(0, MAX_NAVIGATION_LINKS);
}

function getFallbackBrand(blueprint: Blueprint): BrandBrief {
  const name = blueprint.projectName.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  return {
    displayName: name,
    tagline: name,
    language: 'en',
    photoSubject: blueprint.description.slice(0, 100),
    contact: {},
    colors: {},
    directions: [],
  };
}

function createContext(input: {
  theme: SiteTheme;
  seed: number;
  uploads: DescribedImage[];
  routes: string[];
  photoSubject: string;
  /** What the site is about, to leave out photos that do not fit its audience. */
  about: string;
  language: string;
  existing?: SiteContent;
}): SectionContext {
  const { existing, seed, about, ...rest } = input;
  const random = createRandom(seed);
  const knownImages = new Map<string, SiteImage>();
  const usedVariants = new Map<string, number>();

  for (const section of existing?.pages.flatMap((page) => page.sections) ?? []) {
    const images = [section.image, ...(section.images ?? []), ...(section.items ?? []).map((item) => item.image)];
    images.forEach((image) => image && knownImages.set(image.alt, image));
    const key = `${section.type}:${section.variant}`;
    usedVariants.set(key, (usedVariants.get(key) ?? 0) + 1);
  }

  return {
    ...rest,
    random,
    knownImages,
    usedVariants,
    photos: new PhotoPicker(random, [...knownImages.values()].map((image) => image.src), getUnfittingGender(about)),
    contactHref: getContactHref(input.routes),
  };
}

/** Writes several pages in parallel requests. A page that fails gets simple content from the plan. */
async function writePages(
  blueprint: Blueprint,
  brand: BrandBrief,
  pages: BlueprintPage[],
  allPages: BlueprintPage[],
  options: Required<Pick<DesignOptions, 'brief' | 'uploads'>> & Pick<DesignOptions, 'isOffline'>,
  context: SectionContext
) {
  const warnings: string[] = [];
  const planned = blueprint.features.map((feature) => feature.name);
  const source = `${options.brief} ${JSON.stringify(brand.contact)}`;
  const clean = (sections: RawObject[]) => cleanSections(dropInventedFacts(sections, source), source, planned);
  const home = pages.find((page) => page.route === '/');
  const inner = pages.filter((page) => page.route !== '/');
  const batches: BlueprintPage[][] = home ? [[home]] : [];
  for (let index = 0; index < inner.length; index += PAGES_PER_REQUEST) {
    batches.push(inner.slice(index, index + PAGES_PER_REQUEST));
  }

  const results = await Promise.all(
    batches.map(async (batch): Promise<RawObject> => {
      if (options.isOffline) {
        return {};
      }
      const isHome = batch[0] === home;
      try {
        const { data } = await requestJson(
          AITask.SITE_DESIGN,
          buildPagesPrompt({
            blueprint,
            brand,
            pages: batch,
            allPages,
            outline: isHome ? suggestOutline(blueprint.siteType ?? 'company', context.random) : undefined,
            brief: options.brief,
            uploads: options.uploads,
          }),
          {
            maxTokens: 12_000,
            temperature: 0.95,
            deadlineMs: PAGES_DEADLINE_MS,
            validate: (parsed) =>
              checkPages(parsed, batch.map((page) => page.route), isHome ? MIN_HOME_SECTIONS : MIN_PAGE_SECTIONS, clean) ??
              (isHome && !usesUploads(parsed, options.uploads) ? 'the client images are not used' : null),
          }
        );
        return data;
      } catch (error) {
        aiLogger.warn('Page content fell back to the plan', undefined, AITask.SITE_DESIGN, {
          routes: batch.map((page) => page.route),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        warnings.push(
          `The AI models were busy, so ${batch.map((page) => page.name).join(', ')} uses ready-made copy for this kind of business. Ask for a follow-up change to make it more personal.`
        );
        return {};
      }
    })
  );

  const written = dropRepeatedQuestions(
    results.flatMap(parseRawPages).map((page) => ({
      ...page,
      description: page.description && cleanClaims(page.description, source),
      sections: clean(page.sections),
    }))
  );
  const built = pages.map((page) => {
    const raw: RawPage = written.find((entry) => entry.route === page.route) ?? {
      route: page.route,
      sections: clean(
        composePage(page, { brief: options.brief, blueprint, brand, random: context.random }) ??
          buildFallbackSections(page, blueprint, brand)
      ),
    };
    const needsContact = context.contactHref === page.route || (page.route === '/' && context.contactHref === '/#contact');
    const description = raw.description || cleanClaims(page.description, source) || page.name;
    return buildPage({ ...raw, description }, page, context, needsContact);
  });

  return {
    pages: built,
    homeSections: written.find((page) => page.route === '/')?.sections,
    action: home ? (resolveLink(results[0].action, context) ?? getMainAction(built, context)) : undefined,
    warnings,
  };
}

/** The button of the home hero doubles as the one in the header when it leads to the contact form. */
function getMainAction(pages: SitePage[], context: SectionContext) {
  const cta = pages.find((page) => page.route === '/')?.sections[0]?.cta;
  return cta?.href === context.contactHref ? cta : undefined;
}

async function writeSamples(blueprint: Blueprint, brand: BrandBrief, isOffline = false) {
  const models = resolveModels(blueprint);
  if (!models.some((model) => model.name !== INQUIRY_MODEL)) {
    return cleanSamples({}, models);
  }
  if (isOffline) {
    return cleanSamples(composeSamples(blueprint, brand), models);
  }
  try {
    const { data } = await requestJson(AITask.SITE_DESIGN, buildSamplesPrompt(blueprint, brand, models), {
      maxTokens: 6000,
      temperature: 0.7,
      deadlineMs: SAMPLES_DEADLINE_MS,
      validate: (parsed) =>
        Object.keys(asObject(asObject(parsed).records)).length > 0 ? null : 'no records were returned',
    });
    return cleanSamples(data.records, models);
  } catch {
    return cleanSamples(composeSamples(blueprint, brand), models);
  }
}

/** The model may skip some of the client's photos. They take the place of stock photos on the home page. */
function placeUnusedUploads(pages: SitePage[], uploads: DescribedImage[]) {
  const markup = JSON.stringify(pages);
  const unused = uploads.filter((image) => image.role === 'photo' && !markup.includes(image.src));
  const isStock = (image?: SiteImage): image is SiteImage => Boolean(image?.src.startsWith('https://'));
  const slots = [...pages]
    .sort((left, right) => Number(right.route === '/') - Number(left.route === '/'))
    .flatMap((page) => page.sections)
    .flatMap((section) => [section.image, ...(section.type === 'gallery' ? (section.images ?? []) : [])])
    .filter(isStock);

  unused.slice(0, slots.length).forEach((upload, index) => {
    slots[index].src = upload.src;
    slots[index].alt = upload.description;
  });
}

/** Designs a complete website for a blueprint: theme, pages, imagery, and starter records. */
export async function designSite(input: Blueprint, options: DesignOptions): Promise<DesignResult> {
  const uploads = options.uploads ?? [];
  const brand = input.brand ?? getFallbackBrand(input);
  const blueprint = completeBlueprint({ ...input, brand });
  const seed = options.seed ?? createSeed();
  const theme = createTheme(seed, brand, options.recentDirections);
  const { headers, footers } = DIRECTIONS[theme.direction];
  const random = createRandom(seed + 1);
  const labels = getLabels(brand.language);
  const publicPages = blueprint.pages.filter(isPublicPage);
  const context = createContext({
    theme,
    seed: seed + 2,
    uploads,
    routes: publicPages.map((page) => page.route),
    photoSubject: brand.photoSubject,
    about: [brand.displayName, brand.tagline, brand.photoSubject, blueprint.description].join(' '),
    language: brand.language,
  });

  const [written, samples] = await Promise.all([
    writePages(blueprint, brand, publicPages, publicPages, { brief: options.brief, uploads, isOffline: options.isOffline }, context),
    writeSamples(blueprint, brand, options.isOffline),
  ]);

  placeUnusedUploads(written.pages, uploads);

  const content: SiteContent = {
    name: brand.displayName,
    tagline: brand.tagline,
    description: written.pages[0]?.description || blueprint.description,
    language: brand.language,
    direction: isArabicScript(brand.language) ? 'rtl' : 'ltr',
    logo: getLogo(uploads, brand.displayName),
    contact: brand.contact,
    header: pick(random, headers),
    footer: pick(random, footers),
    commerce: blueprint.siteType === 'store',
    navigation: buildNavigation(written.pages, written.homeSections),
    workspaceLinks: [{ label: labels.workspace.overview, href: DASHBOARD_ROUTE }],
    action: written.action ?? { label: labels.send, href: context.contactHref },
    labels,
    pages: written.pages,
  };

  return {
    blueprint: { ...blueprint, site: { version: 1, theme, content: compact(content), samples } },
    warnings: written.warnings,
  };
}

function getLogo(uploads: DescribedImage[], name: string): SiteImage | undefined {
  const logo = uploads.find((image) => image.role === 'logo');
  return logo && { src: logo.src, alt: name };
}

/**
 * Brings the stored design in line with a blueprint that was edited by hand: removed pages leave,
 * renamed pages follow, and only new pages are written.
 */
export async function syncSite(input: Blueprint, options: DesignOptions): Promise<DesignResult> {
  if (!input.site) {
    return designSite(input, options);
  }

  const { site } = input;
  const blueprint = completeBlueprint(input);
  const publicPages = blueprint.pages.filter(isPublicPage);
  const newPages = publicPages.filter((page) => !site.content.pages.some((entry) => entry.route === page.route));
  const brand = getCurrentBrand(blueprint, site);
  const context = createContext({
    theme: site.theme,
    seed: createSeed(),
    uploads: options.uploads ?? [],
    routes: publicPages.map((page) => page.route),
    photoSubject: brand.photoSubject,
    about: [brand.displayName, brand.tagline, brand.photoSubject, blueprint.description].join(' '),
    language: site.content.language,
    existing: site.content,
  });

  const [written, samples] = await Promise.all([
    newPages.length > 0
      ? writePages(blueprint, brand, newPages, publicPages, { brief: options.brief, uploads: [] }, context)
      : { pages: [] as SitePage[], warnings: [] as string[] },
    syncSamples(blueprint, site, brand),
  ]);

  const pages = publicPages.flatMap((page): SitePage[] => {
    const existing = site.content.pages.find((entry) => entry.route === page.route);
    const fresh = written.pages.find((entry) => entry.route === page.route);
    return existing ? [{ ...existing, name: page.name }] : fresh ? [fresh] : [];
  });
  return {
    blueprint: finishSite(blueprint, { ...site, samples }, pages, context),
    warnings: written.warnings,
  };
}

function getCurrentBrand(blueprint: Blueprint, site: SiteSpec): BrandBrief {
  return {
    ...(blueprint.brand ?? getFallbackBrand(blueprint)),
    displayName: site.content.name,
    tagline: site.content.tagline,
    language: site.content.language,
    contact: site.content.contact,
  };
}

/** Keeps the records of existing tables and writes starter records only for new ones. */
async function syncSamples(blueprint: Blueprint, site: SiteSpec, brand: BrandBrief, patch: RawObject = {}) {
  const models = resolveModels(blueprint);
  const replaced = asObject(patch.records);
  const added = asObject(patch.addRecords);
  const isNew = (model: ResolvedModel) =>
    model.name !== INQUIRY_MODEL && !(model.name in site.samples) && !(model.name in replaced) && !(model.name in added);
  const written = models.some(isNew) ? await writeSamples(blueprint, brand) : {};

  return fitRecords(
    Object.fromEntries(
      models.map(({ name }) => [
        name,
        [...asList(replaced[name] ?? site.samples[name] ?? written[name]), ...asList(added[name])],
      ])
    ),
    models
  );
}

/** Refreshes everything derived from the page list: menu, links, and the blueprint's own pages. */
function finishSite(blueprint: Blueprint, site: SiteSpec, pages: SitePage[], context: SectionContext): Blueprint {
  const isValidHref = (href: string) => {
    const [route, anchor] = href.split('#');
    const page = pages.find((entry) => entry.route === (route || '/'));
    return !href.startsWith('/') || href === DASHBOARD_ROUTE ||
      Boolean(page && (!anchor || page.sections.some((section) => section.id === anchor)));
  };
  const fixLink = <T extends { href: string } | undefined>(link: T): T =>
    link && !isValidHref(link.href) ? { ...link, href: context.contactHref } : link;

  const fixedPages = pages.map((page) => ({
    ...page,
    sections: page.sections.map((section) =>
      compact({ ...section, cta: fixLink(section.cta), secondaryCta: fixLink(section.secondaryCta) })
    ),
  }));
  const previous = site.content.navigation;
  const inner = buildNavigation(fixedPages);
  const keepsAnchors = previous.some((link) => link.href.includes('#')) && inner.length < 2;
  const contentPages = fixedPages.map(
    (page): BlueprintPage => ({
      name: page.name,
      route: page.route,
      description: page.description || page.name,
      components: page.sections.map((section) => humanize(section.type)),
      kind: 'content',
    })
  );

  return completeBlueprint({
    ...blueprint,
    pages: contentPages,
    site: {
      ...site,
      content: {
        ...site.content,
        pages: fixedPages,
        action: fixLink(site.content.action),
        navigation: keepsAnchors ? [...previous.filter((link) => isValidHref(link.href)), ...inner].slice(0, MAX_NAVIGATION_LINKS) : inner,
      },
    },
  });
}

const PATCH_KEYS = ['brand', 'theme', 'language', 'redesign', 'pages', 'removePages', 'dataModels', 'removeModels'];

function checkPatch(parsed: unknown, site: SiteSpec, uploads: DescribedImage[]) {
  const patch = asObject(parsed);
  if (!PATCH_KEYS.some((key) => key in patch)) {
    return 'the patch changes nothing';
  }
  if (!usesUploads(parsed, uploads)) {
    return 'the client images are not used';
  }
  for (const page of parseRawPages(patch)) {
    const existing = site.content.pages.find((entry) => entry.route === page.route);
    for (const section of page.sections) {
      const isKnown = existing?.sections.some((entry) => entry.id === section.id);
      const problem = isKnown ? null : getProblem(section);
      if (problem) {
        return `${page.route}: ${problem}`;
      }
    }
  }
  return null;
}

function patchTheme(theme: SiteTheme, raw: RawObject, language: string, languageChanged: boolean): SiteTheme {
  const direction = isKnownDirection(raw.direction) ? raw.direction : theme.direction;
  const changesFonts = direction !== theme.direction || languageChanged;
  const [headingFont, bodyFont] = changesFonts
    ? pickFonts(direction, language, Math.random())
    : [theme.headingFont, theme.bodyFont];
  const mode = oneOf(raw.mode, ['white', 'paper', 'tinted', 'night', 'deep'] as const);
  // A new mode replaces a custom background, unless the client asked for both.
  const keepsBackground = raw.background === undefined && !mode;

  return compact<SiteTheme>({
    ...theme,
    direction,
    headingFont,
    bodyFont,
    mode: mode ?? theme.mode,
    primary: isHexColor(raw.primary) ? raw.primary : theme.primary,
    accent: isHexColor(raw.accent) ? raw.accent : raw.accent === '' || raw.accent === null ? undefined : theme.accent,
    background: isHexColor(raw.background) ? raw.background : keepsBackground ? theme.background : undefined,
    corners:
      oneOf(raw.corners, ['sharp', 'soft', 'round'] as const) ??
      (direction !== theme.direction ? DIRECTIONS[direction].corners : theme.corners),
  });
}

/** Applies a client request to an existing site. Anything the request does not touch is untouched. */
export async function editSite(input: Blueprint, request: string, uploads: DescribedImage[]): Promise<EditResult> {
  const designed = input.site ? { blueprint: input, warnings: [] } : await designSite(input, { brief: input.description, uploads });
  const site = designed.blueprint.site as SiteSpec;
  const { data: patch, provider } = await requestJson(AITask.SITE_EDIT, buildEditPrompt(designed.blueprint, site, request, uploads), {
    maxTokens: 16_000,
    temperature: 0.6,
    validate: (parsed) => checkPatch(parsed, site, uploads),
  });

  return {
    blueprint: await applySitePatch(designed.blueprint, patch, request, uploads),
    warnings: designed.warnings,
    summary: cleanText(patch.summary, 300) ?? '',
    provider,
  };
}

/** Puts a patch into a site. It comes from a model, or straight from the controls of the builder. */
export async function applySitePatch(
  blueprint: Blueprint,
  patch: RawObject,
  request: string,
  uploads: DescribedImage[] = []
): Promise<Blueprint> {
  const site = blueprint.site as SiteSpec;
  const brandPatch = asObject(patch.brand);
  const themePatch = asObject(patch.theme);
  const contactPatch = asObject(brandPatch.contact);
  const language = /^[a-z]{2}$/.test(String(patch.language)) ? String(patch.language) : site.content.language;
  const languageChanged = language !== site.content.language;
  const redesign = patch.redesign === true;
  const brand = getCurrentBrand(blueprint, site);
  const patchedTheme = patchTheme(site.theme, themePatch, language, languageChanged);
  const theme = redesign && !isKnownDirection(themePatch.direction)
    ? createTheme(
        createSeed(),
        {
          ...brand,
          language,
          colors: { primary: patchedTheme.primary, accent: patchedTheme.accent, background: patchedTheme.background },
        },
        [site.theme.direction]
      )
    : patchedTheme;

  const removed = new Set((Array.isArray(patch.removePages) ? patch.removePages : []).map((route) => normalizeGeneratedRoute(String(route))));
  removed.delete('/');
  // What the client already has on the site counts as said by the client.
  const known = `${request} ${JSON.stringify(site.content.pages)}`;
  const rawPages = parseRawPages(patch)
    .filter((page) => !isWorkspaceRoute(page.route))
    .map((page) => ({ ...page, sections: cleanSections(page.sections, known) }));
  const existingPages = renameInPages(site.content.pages, site.content.name, cleanText(brandPatch.name, 60)).filter(
    (page) => !removed.has(page.route)
  );
  const addedPages = rawPages.filter((page) => !removed.has(page.route) && !existingPages.some((entry) => entry.route === page.route));
  const context = createContext({
    theme,
    seed: createSeed(),
    uploads,
    routes: [...existingPages, ...addedPages].map((page) => page.route),
    photoSubject: brand.photoSubject,
    about: [brand.displayName, brand.tagline, brand.photoSubject, blueprint.description].join(' '),
    language,
    existing: site.content,
  });

  const pages = [
    ...existingPages.map((page) => {
      const raw = rawPages.find((entry) => entry.route === page.route);
      return raw ? patchPage(page, raw, context) : page;
    }),
    ...addedPages.map((page) => {
      const name = page.name ?? humanize(page.route.split('/').pop() ?? '');
      return buildPage(page, { route: page.route, name, description: page.description ?? name, components: [] }, context, false);
    }),
  ];
  if (redesign) {
    context.usedVariants.clear();
    pages.forEach((page) => {
      page.sections = page.sections.map((section) => restyleSection(section, context));
      assignTones(page.sections, context.random);
    });
  }

  const direction = DIRECTIONS[theme.direction];
  const content: SiteContent = compact({
    ...site.content,
    name: cleanText(brandPatch.name, 60) ?? site.content.name,
    tagline: cleanText(brandPatch.tagline, 140) ?? site.content.tagline,
    contact: patchContact(site.content.contact, contactPatch),
    language,
    direction: isArabicScript(language) ? 'rtl' : 'ltr',
    labels: getLabels(language),
    workspaceLinks: [{ label: getLabels(language).workspace.overview, href: DASHBOARD_ROUTE }],
    logo: getLogo(uploads, site.content.name) ?? site.content.logo,
    action: resolveLink(brandPatch.action, context) ?? site.content.action,
    header: oneOf(themePatch.header, ['bar', 'centered', 'pill', 'split'] as const) ?? (redesign ? pick(context.random, direction.headers) : site.content.header),
    footer: oneOf(themePatch.footer, ['columns', 'statement', 'compact'] as const) ?? (redesign ? pick(context.random, direction.footers) : site.content.footer),
    pages,
  });

  const withModels = patchModels({ ...blueprint, brand: { ...brand, displayName: content.name, language, contact: content.contact } }, patch);
  const samples = await syncSamples(withModels, site, { ...brand, language }, patch);

  return finishSite(withModels, { ...site, theme, content, samples }, pages, context);
}

/** An empty value takes a detail off the site. A detail that is not mentioned stays. */
function patchContact(current: SiteContent['contact'], raw: RawObject): SiteContent['contact'] {
  const kept = Object.entries(current).filter(([key]) => raw[key] !== '');
  return { ...Object.fromEntries(kept), ...parseContact(raw) };
}

/** The old name also appears in headings and paragraphs, so a new one replaces it there too. */
function renameInPages(pages: SitePage[], from: string, to: string | undefined): SitePage[] {
  if (!to || to === from || from.length < 4) {
    return pages;
  }
  const inJson = (value: string) => JSON.stringify(value).slice(1, -1);
  return JSON.parse(JSON.stringify(pages).replaceAll(inJson(from), () => inJson(to))) as SitePage[];
}

function patchPage(page: SitePage, raw: RawPage, context: SectionContext): SitePage {
  const ids = new Set(page.sections.map((section) => section.id));
  const sections = raw.sections.flatMap((entry): SiteSection[] => {
    const current = page.sections.find((section) => section.id === entry.id);
    if (current) {
      return [Object.keys(entry).length === 1 ? current : mergeSection(current, entry, context)];
    }
    const id = createSectionId(String(entry.type), ids);
    const built = buildSection(entry, id, page.route !== '/', context);
    if (!built) {
      return [];
    }
    ids.add(id);
    const accentTaken = page.sections.some((section) => section.tone === 'accent');
    built.tone = oneOf(entry.tone, ['base', 'tint', 'inverse', 'accent'] as const) ?? (built.type === 'cta' && !accentTaken ? 'accent' : 'base');
    return [built];
  });

  // Models often return only the sections they changed. The rest stay where they were unless removal was asked for.
  const removed = new Set(raw.removeSections);
  const kept = sections.filter((section) => !removed.has(section.id));
  page.sections.forEach((section, index) => {
    if (removed.has(section.id) || kept.some((entry) => entry.id === section.id)) {
      return;
    }
    const before = page.sections
      .slice(0, index)
      .reverse()
      .map((entry) => kept.findIndex((candidate) => candidate.id === entry.id))
      .find((position) => position >= 0);
    kept.splice(before === undefined ? 0 : before + 1, 0, section);
  });

  return {
    ...page,
    name: raw.name ?? page.name,
    description: raw.description ?? page.description,
    sections: kept.length > 0 ? kept : page.sections,
  };
}

function patchModels(blueprint: Blueprint, patch: RawObject): Blueprint {
  const removed = new Set((Array.isArray(patch.removeModels) ? patch.removeModels : []).map(String));
  const rawModels = asList(patch.dataModels);
  // The shared validator normalises names and field types.
  const changed = rawModels.length > 0
    ? (validateBlueprint({ ...blueprint, dataModels: rawModels }).blueprint?.dataModels ?? [])
    : [];
  const kept = blueprint.dataModels
    .filter((model) => !removed.has(model.name))
    .map((model) => changed.find((entry) => entry.name === model.name) ?? model);
  const added = changed.filter((model) => !blueprint.dataModels.some((entry) => entry.name === model.name));
  return completeBlueprint({ ...blueprint, dataModels: [...kept, ...added] });
}
