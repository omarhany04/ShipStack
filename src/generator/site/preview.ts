import type { Blueprint } from '@/validators/blueprint.validator';
import { describeModels, resolveModels } from './schema';
import { getFontsUrl, renderThemeCss } from './theme';
import type { SampleRecord, SiteContent } from './types';

/** Everything the preview frame needs to show a site. */
export interface SitePreview {
  content: SiteContent;
  themeCss: string;
  fontsUrl: string;
  models: ReturnType<typeof describeModels>['meta'];
  navigation: ReturnType<typeof describeModels>['navigation'];
  samples: Record<string, SampleRecord[]>;
}

function inlineImages<T>(value: T, images: Map<string, string>): T {
  if (typeof value === 'string') {
    return (images.get(value) ?? value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => inlineImages(entry, images)) as T;
  }
  return value && typeof value === 'object'
    ? (Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, inlineImages(entry, images)])) as T)
    : value;
}

/** Describes a designed site for the preview frame. Attached images travel with it as data. */
export function buildSitePreview(
  blueprint: Blueprint,
  images: Array<{ path: string; content: string }> = []
): SitePreview | null {
  const { site } = blueprint;
  if (!site) {
    return null;
  }

  const models = resolveModels(blueprint);
  const { meta, navigation } = describeModels(models, site);
  const sources = new Map(images.map((image) => [`/${image.path.replace(/^public\//, '')}`, image.content]));
  const variables = `:root {\n  --font-heading: '${site.theme.headingFont}', sans-serif;\n  --font-body: '${site.theme.bodyFont}', sans-serif;\n}`;

  return {
    content: sources.size > 0 ? inlineImages(site.content, sources) : site.content,
    themeCss: `${variables}\n\n${renderThemeCss(site.theme, site.content.language)}`,
    fontsUrl: getFontsUrl(site.theme),
    models: meta,
    navigation,
    samples: Object.fromEntries(models.map((model) => [model.key, site.samples[model.name] ?? []])),
  };
}
