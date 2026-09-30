import type {
  Blueprint,
  BlueprintApiEndpoint,
  BlueprintDataModel,
  BlueprintField,
  BlueprintPage,
} from '@/validators/blueprint.validator';
import { getLabels } from './labels';
import { capitalize } from './text';
import type { SampleRecord, SiteSpec } from './types';

export interface ResolvedField {
  name: string;
  label: string;
  type: 'string' | 'text' | 'number' | 'boolean' | 'date' | 'relation';
  required: boolean;
  /** Name of the related model. */
  relation?: string;
}

export interface ResolvedModel {
  name: string;
  /** Prisma client accessor. */
  key: string;
  slug: string;
  label: string;
  titleField: string;
  fields: ResolvedField[];
}

export const DASHBOARD_ROUTE = '/dashboard';
export const INQUIRY_MODEL = 'Inquiry';

const MANAGED_FIELDS = new Set(['id', 'createdAt', 'updatedAt']);
const SECRET_FIELD = /password|passwordHash|token|secret/i;
const LONG_TEXT_FIELD = /description|message|notes?$|bio|content|body|summary|address$/i;
const TITLE_FIELDS = ['title', 'name', 'fullName', 'label', 'subject', 'number', 'code', 'email'];
const WORKSPACE_ROUTE = /^\/(dashboard|admin|workspace|manage|settings|login|signin|sign-in|signup|sign-up|register|account|profile)(\/|$)/i;

export function humanize(name: string) {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function pluralize(word: string) {
  if (/[^aeiou]y$/i.test(word)) {
    return `${word.slice(0, -1)}ies`;
  }
  return /(s|x|z|ch|sh)$/i.test(word) ? `${word}es` : `${word}s`;
}

function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

export function getModelSlug(name: string) {
  return pluralize(name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase());
}

function buildInquiryModel(language: string): BlueprintDataModel {
  const labels = getLabels(language);
  const field = (name: string, label: string, required: boolean): BlueprintField => ({
    name,
    label,
    type: 'string',
    required,
  });
  return {
    name: INQUIRY_MODEL,
    label: language.startsWith('ar') ? 'الرسائل والطلبات' : 'Inquiries',
    fields: [
      { name: 'id', type: 'string', required: true },
      field('name', labels.name, true),
      field('email', labels.email, true),
      field('phone', labels.phone, false),
      field('subject', labels.subject, false),
      field('message', labels.message, true),
      { name: 'createdAt', type: 'date', required: true },
      { name: 'updatedAt', type: 'date', required: true },
    ],
  };
}

/** Cleans the blueprint models into something Prisma, the API, and the workspace all agree on. */
export function resolveModels(blueprint: Blueprint): ResolvedModel[] {
  const names = new Set(blueprint.dataModels.map((model) => model.name));

  return blueprint.dataModels.map((model) => {
    const fields: ResolvedField[] = [];
    const taken = new Set<string>();

    for (const field of model.fields) {
      if (MANAGED_FIELDS.has(field.name) || SECRET_FIELD.test(field.name)) {
        continue;
      }

      const target = field.relation;
      let resolved: ResolvedField;
      if (field.type === 'relation' && target && names.has(target)) {
        // "bookings: relation Booking" describes the other side of the link, which Prisma derives.
        const isInverse = field.name.toLowerCase() === pluralize(target).toLowerCase();
        if (isInverse) {
          continue;
        }
        const base = field.name.replace(/Id$/, '') || lowerFirst(target);
        resolved = {
          name: `${base}Id`,
          label: field.label ?? humanize(base),
          type: 'relation',
          required: field.required,
          relation: target,
        };
      } else {
        const type = field.type === 'relation' ? 'string' : field.type;
        resolved = {
          name: field.name,
          label: field.label ?? humanize(field.name),
          type: type === 'string' && LONG_TEXT_FIELD.test(field.name) ? 'text' : type,
          required: field.required,
        };
      }

      if (/^[a-zA-Z][a-zA-Z0-9]*$/.test(resolved.name) && !taken.has(resolved.name)) {
        taken.add(resolved.name);
        fields.push(resolved);
      }
    }

    const titleField =
      TITLE_FIELDS.find((name) => fields.some((field) => field.name === name)) ??
      fields.find((field) => field.type === 'string')?.name ??
      fields[0]?.name ??
      'id';
    // The title leads every table and form.
    fields.sort((left, right) => Number(right.name === titleField) - Number(left.name === titleField));

    return {
      name: model.name,
      key: lowerFirst(model.name),
      slug: getModelSlug(model.name),
      label: model.label ?? humanize(pluralize(model.name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))),
      titleField,
      fields,
    };
  });
}

export function isWorkspaceRoute(route: string) {
  return WORKSPACE_ROUTE.test(route);
}

export function isPublicPage(page: BlueprintPage) {
  return page.kind !== 'app' && !isWorkspaceRoute(page.route) && !page.route.includes('[');
}

/**
 * Adds everything the generated project always ships with: the inquiry inbox, one API per model,
 * and a dashboard page per model. The blueprint shown to the user then matches the real output.
 */
export function completeBlueprint(blueprint: Blueprint): Blueprint {
  const language = blueprint.site?.content.language ?? blueprint.brand?.language ?? 'en';
  const labels = getLabels(language);
  const dataModels = [
    ...blueprint.dataModels.filter((model) => model.name !== INQUIRY_MODEL && model.fields.length > 0),
    buildInquiryModel(language),
  ];
  const models = resolveModels({ ...blueprint, dataModels });

  const apiEndpoints = models.flatMap((model): BlueprintApiEndpoint[] => {
    const path = `/api/${model.slug}`;
    const label = humanize(model.name).toLowerCase();
    return [
      { method: 'GET', path, description: `List and search ${humanize(pluralize(model.name)).toLowerCase()}`, relatedModel: model.name },
      { method: 'POST', path, description: `Create a new ${label}`, relatedModel: model.name },
      { method: 'GET', path: `${path}/[id]`, description: `Read one ${label}`, relatedModel: model.name },
      { method: 'PATCH', path: `${path}/[id]`, description: `Update one ${label}`, relatedModel: model.name },
      { method: 'DELETE', path: `${path}/[id]`, description: `Delete one ${label}`, relatedModel: model.name },
    ];
  });

  const modelRoutes = new Set(models.map((model) => `/${model.slug}`));
  const isApp = blueprint.siteType === 'app';
  const publicPages = blueprint.pages
    // In an app, "/tasks" means the working screen, which lives in the dashboard.
    .filter((page) => isPublicPage(page) && !(isApp && modelRoutes.has(page.route)))
    .map((page): BlueprintPage => ({ ...page, route: page.route === '/home' ? '/' : page.route, kind: 'content' }));
  const workspacePages: BlueprintPage[] = [
    {
      name: labels.workspace.overview,
      route: DASHBOARD_ROUTE,
      description: 'Private overview of the latest records and totals',
      components: ['Overview'],
      kind: 'app',
    },
    ...models.map(
      (model): BlueprintPage => ({
        name: model.label,
        route: `${DASHBOARD_ROUTE}/${model.slug}`,
        description: `Search, add, edit, and delete ${humanize(pluralize(model.name)).toLowerCase()}`,
        components: ['Collection'],
        kind: 'app',
      })
    ),
  ];

  return {
    ...blueprint,
    dataModels,
    apiEndpoints,
    pages: [...publicPages, ...workspacePages],
    techStack: {
      frontend: 'Next.js + Tailwind CSS',
      backend: 'Next.js API Routes',
      database: 'PostgreSQL + Prisma',
      auth: 'Password-protected dashboard',
    },
  };
}

/** Parents first, so seeding never references a record that does not exist yet. */
export function sortByDependency(models: ResolvedModel[]) {
  const sorted: ResolvedModel[] = [];
  const visited = new Set<string>();

  const visit = (model: ResolvedModel) => {
    if (visited.has(model.name)) {
      return;
    }
    visited.add(model.name);
    for (const field of model.fields) {
      const parent = models.find((entry) => entry.name === field.relation);
      if (parent) {
        visit(parent);
      }
    }
    sorted.push(model);
  };

  models.forEach(visit);
  return sorted;
}

function toSampleValue(field: ResolvedField, value: unknown): SampleRecord[string] | undefined {
  if (value === null || value === undefined || value === '') {
    return field.type === 'boolean' ? false : field.required ? undefined : null;
  }
  switch (field.type) {
    case 'number': {
      const parsed = typeof value === 'number' ? value : Number(String(value).replace(/[^\d.-]/g, ''));
      return Number.isFinite(parsed) ? parsed : undefined;
    }
    case 'boolean':
      return value === true || value === 'true';
    case 'date': {
      const parsed = new Date(String(value));
      return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
    }
    default:
      return String(value).slice(0, 500);
  }
}

/** Fields whose exact spelling matters. */
const EXACT_FIELD = /email|url|link|slug|sku|code|handle|username|currency|unit/i;
const PERSON_FIELD = /^(full|first|last|customer|client|patient|guest|member|author|owner|agent)_?name$|^(instructor|trainer|coach|teacher|author|doctor|chef|stylist|agent|barber|dentist|lawyer|therapist)$/i;

function fixCase(field: ResolvedField, value: SampleRecord[string]) {
  if (typeof value !== 'string' || (field.type !== 'string' && field.type !== 'text') || EXACT_FIELD.test(field.name)) {
    return value;
  }
  return PERSON_FIELD.test(field.name) && value === value.toLowerCase()
    ? value.replace(/(^|[\s-])([a-z])/g, (match) => match.toUpperCase())
    : capitalize(value);
}

/** Keeps the usable records and links them to each other. Incomplete records are dropped. */
export function cleanSamples(raw: unknown, models: ResolvedModel[]): Record<string, SampleRecord[]> {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const samples: Record<string, SampleRecord[]> = {};

  for (const model of sortByDependency(models)) {
    const rows = Array.isArray(source[model.name]) ? (source[model.name] as unknown[]) : [];
    samples[model.name] = [];

    rows.slice(0, 8).forEach((row, rowIndex) => {
      if (!row || typeof row !== 'object') {
        return;
      }
      const values = row as Record<string, unknown>;
      const record: SampleRecord = { id: `${model.key}-${rowIndex + 1}` };
      for (const field of model.fields) {
        if (field.type === 'relation') {
          const parents = samples[field.relation ?? ''] ?? [];
          const parent = parents[rowIndex % Math.max(1, parents.length)];
          if (!parent && field.required) {
            return;
          }
          record[field.name] = parent?.id ?? null;
          continue;
        }
        const value = toSampleValue(field, values[field.name]);
        if (value === undefined) {
          return;
        }
        record[field.name] = fixCase(field, value);
      }
      samples[model.name].push(record);
    });
  }

  return samples;
}

/** Records per table that a client can keep in the design itself. */
export const MAX_CLIENT_RECORDS = 200;

function getEmptyValue(field: ResolvedField): SampleRecord[string] {
  if (!field.required) {
    return field.type === 'boolean' ? false : null;
  }
  switch (field.type) {
    case 'number':
      return 0;
    case 'boolean':
      return false;
    case 'date':
      return new Date().toISOString();
    default:
      return '';
  }
}

/**
 * Fits records the client owns to the current fields. Nothing is dropped except records whose required
 * parent is gone: a missing value stays empty, so an added field never costs the client their data.
 */
export function fitRecords(source: Record<string, unknown>, models: ResolvedModel[]): Record<string, SampleRecord[]> {
  const records: Record<string, SampleRecord[]> = {};

  for (const model of sortByDependency(models)) {
    const rows = Array.isArray(source[model.name]) ? (source[model.name] as unknown[]) : [];
    const ids = new Set<string>();
    records[model.name] = rows.slice(0, MAX_CLIENT_RECORDS).flatMap((row): SampleRecord[] => {
      if (!row || typeof row !== 'object') {
        return [];
      }
      const values = row as Record<string, unknown>;
      let id = typeof values.id === 'string' && /^[\w-]{1,60}$/.test(values.id) ? values.id : '';
      for (let index = ids.size + 1; !id || ids.has(id); index += 1) {
        id = `${model.key}-${index}`;
      }

      const record: SampleRecord = { id };
      for (const field of model.fields) {
        if (field.type === 'relation') {
          const parents = records[field.relation ?? ''] ?? [];
          const parent = parents.find((entry) => entry.id === values[field.name]) ?? (field.required ? parents[0] : undefined);
          if (!parent && field.required) {
            return [];
          }
          record[field.name] = parent?.id ?? null;
        } else {
          record[field.name] = toSampleValue(field, values[field.name]) ?? getEmptyValue(field);
        }
      }
      ids.add(id);
      return [record];
    });
  }

  return records;
}

/** Short lists such as "status" become a select, using the values that already occur. */
export function getFieldOptions(field: ResolvedField, samples: SampleRecord[]) {
  if (field.type !== 'string' || !/status|type|category|priority|stage|role|plan|level|department|channel/i.test(field.name)) {
    return undefined;
  }
  const values = [...new Set(samples.map((sample) => sample[field.name]).filter((value): value is string => typeof value === 'string'))];
  return values.length >= 2 ? values : undefined;
}

/** Model descriptions for the forms, tables, and menu of the workspace. */
export function describeModels(models: ResolvedModel[], site: SiteSpec) {
  const slugs = new Map(models.map((model) => [model.name, model.slug]));
  const meta = models.map((model) => ({
    name: model.name,
    key: model.key,
    slug: model.slug,
    label: model.label,
    titleField: model.titleField,
    fields: model.fields.map((field) => ({
      name: field.name,
      label: field.label,
      type: field.type,
      required: field.required,
      relation: field.relation && slugs.get(field.relation),
      options: getFieldOptions(field, site.samples[model.name] ?? []),
    })),
  }));
  const navigation = [
    { href: DASHBOARD_ROUTE, label: site.content.labels.workspace.overview },
    ...models.map((model) => ({ href: `${DASHBOARD_ROUTE}/${model.slug}`, label: model.label })),
  ];
  return { meta, navigation };
}
