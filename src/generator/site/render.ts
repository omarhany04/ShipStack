import type { GeneratedFile } from '@/generator/types';
import { getGeneratedPageFilePath } from '@/lib/generated-route';
import type { Blueprint } from '@/validators/blueprint.validator';
import { buildPalette } from './color';
import { SITE_KIT } from './kit.generated';
import {
  DASHBOARD_ROUTE,
  getFieldOptions,
  isPublicPage,
  pluralize,
  resolveModels,
  sortByDependency,
  type ResolvedField,
  type ResolvedModel,
} from './schema';
import { renderFontSetup, renderThemeCss } from './theme';
import type { SiteSpec } from './types';

const PRISMA_TYPES: Record<ResolvedField['type'], string> = {
  string: 'String',
  text: 'String',
  number: 'Float',
  boolean: 'Boolean',
  date: 'DateTime',
  relation: 'String',
};
const MODELS_FILE = 'src/lib/models.ts';
const SITE_CONTENT_FILE = 'src/content/site.ts';
const GLOBAL_STYLES_FILE = 'src/app/globals.css';

/** Prints data the way a person would write it: bare keys and single quotes. */
function toSource(value: unknown, depth = 0): string {
  const pad = '  '.repeat(depth + 1);
  const end = '  '.repeat(depth);
  if (Array.isArray(value)) {
    return value.length === 0 ? '[]' : `[\n${value.map((entry) => `${pad}${toSource(entry, depth + 1)},`).join('\n')}\n${end}]`;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
    return entries.length === 0
      ? '{}'
      : `{\n${entries
          .map(([key, entry]) => `${pad}${/^[a-zA-Z_$][\w$]*$/.test(key) ? key : quote(key)}: ${toSource(entry, depth + 1)},`)
          .join('\n')}\n${end}}`;
  }
  return typeof value === 'string' ? quote(value) : String(value);
}

function quote(value: string) {
  const escaped = JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"');
  return value.includes("'") && !value.includes('"') ? `"${escaped}"` : `'${escaped.replace(/'/g, "\\'")}'`;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function renderPrismaSchema(models: ResolvedModel[]) {
  const names = new Map(models.map((model) => [model.name, new Set(['id', 'createdAt', 'updatedAt', ...model.fields.map((field) => field.name)])]));
  const lines = new Map(models.map((model) => [model.name, [] as string[]]));

  const reserveName = (model: string, wanted: string) => {
    const taken = names.get(model) as Set<string>;
    let name = wanted;
    for (let index = 2; taken.has(name); index += 1) {
      name = `${wanted}${index}`;
    }
    taken.add(name);
    return name;
  };

  for (const model of models) {
    const body = lines.get(model.name) as string[];
    for (const field of model.fields) {
      const optional = field.required ? '' : '?';
      const suffix = field.type === 'text' ? ' @db.Text' : field.type === 'boolean' ? ' @default(false)' : '';
      body.push(`${field.name} ${PRISMA_TYPES[field.type]}${field.type === 'boolean' ? '' : optional}${suffix}`);

      if (field.type === 'relation' && field.relation) {
        const base = field.name.replace(/Id$/, '');
        const relationName = `${model.name}${capitalize(base)}`;
        body.push(
          `${reserveName(model.name, base)} ${field.relation}${optional} @relation("${relationName}", fields: [${field.name}], references: [id])`
        );
        const inverse = reserveName(field.relation, pluralize(model.key));
        lines.get(field.relation)?.push(`${inverse} ${model.name}[] @relation("${relationName}")`);
      }
    }
  }

  const blocks = models.map((model) => {
    const indexes = model.fields.filter((field) => field.type === 'relation').map((field) => `@@index([${field.name}])`);
    return `model ${model.name} {
  id String @id @default(cuid())
${(lines.get(model.name) as string[]).map((line) => `  ${line}`).join('\n')}
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

${[...indexes, '@@index([createdAt])'].map((line) => `  ${line}`).join('\n')}
}`;
  });

  return `generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

${blocks.join('\n\n')}
`;
}

function renderModelsFile(models: ResolvedModel[], site: SiteSpec) {
  const types = SITE_KIT[MODELS_FILE].replace(/^\/\/.*\n/, '').split('export const models')[0];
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

  return `${types}export const models: ModelMeta[] = ${toSource(meta)};

export const workspaceNavigation: Array<{ href: string; label: string }> = ${toSource(navigation)};
`;
}

function renderLayout(site: SiteSpec) {
  const { content, theme } = site;
  const fonts = renderFontSetup(theme, content.language);
  return `import type { Metadata, Viewport } from 'next';
${fonts.imports}
import type { ReactNode } from 'react';
import { site } from '@/content/site';
import { siteUrl } from '@/lib/metadata';
import './globals.css';

${fonts.setup}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: site.name,
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: '${buildPalette(theme.mode, theme.primary, theme.background).base.bg}',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={site.language} dir={site.direction} className={\`\${headingFont.variable} \${bodyFont.variable}\`}>
      <body>{children}</body>
    </html>
  );
}
`;
}

function renderContentPage(route: string) {
  return `import { SitePage } from '@/components/site/SitePage';
import { getPageMetadata } from '@/lib/metadata';

export const metadata = getPageMetadata('${route}');

export default function Page() {
  return <SitePage route="${route}" />;
}
`;
}

function renderWorkspacePage(title: string, slug?: string) {
  const props = `title={${quote(title)}}${slug ? ` collection="${slug}"` : ''}`;
  return `import type { Metadata } from 'next';
import { Workspace } from '@/components/workspace/Workspace';

export const metadata: Metadata = {
  title: ${quote(title)},
  robots: { index: false },
};

export default function Page() {
  return <Workspace ${props} />;
}
`;
}

function renderRoute(model: string, isRecord: boolean) {
  const helper = isRecord ? 'recordHandlers' : 'collectionHandlers';
  const methods = isRecord ? 'GET, PATCH, PUT, DELETE' : 'GET, POST';
  return `import { ${helper} } from '@/lib/crud';

export const dynamic = 'force-dynamic';

export const { ${methods} } = ${helper}('${model}');
`;
}

function renderSeed(models: ResolvedModel[]) {
  const steps = sortByDependency(models).map(
    (model) => `  for (const { id, ...data } of sampleData.${model.key} ?? []) {
    const record = data as Prisma.${model.name}UncheckedCreateInput;
    await prisma.${model.key}.upsert({ where: { id: String(id) }, create: { ...record, id: String(id) }, update: record });
  }`
  );
  return `import { PrismaClient, type Prisma } from '@prisma/client';
import { sampleData } from '../src/content/sample-data';

const prisma = new PrismaClient();

/** Adds the starter records. Running it again updates them instead of creating duplicates. */
async function main() {
${steps.join('\n')}
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
`;
}

function renderSampleData(models: ResolvedModel[], site: SiteSpec) {
  const samples = Object.fromEntries(models.map((model) => [model.key, site.samples[model.name] ?? []]));
  return `/** Starter records for the preview and for \`npm run db:seed\`. Safe to edit or empty. */
export const sampleData: Record<string, Array<Record<string, string | number | boolean | null>>> = ${toSource(samples)};
`;
}

function renderIcon(site: SiteSpec) {
  const { theme, content } = site;
  const { accent } = buildPalette(theme.mode, theme.primary, theme.background);
  const initial = [...content.name.trim()][0]?.toUpperCase().replace(/[<>&]/g, '') ?? '';
  const radius = { sharp: 0, soft: 14, round: 32 }[theme.corners];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${radius}" fill="${accent.bg}" />
  <text x="32" y="44" text-anchor="middle" font-family="Georgia, serif" font-size="36" font-weight="600" fill="${accent.ink}">${initial}</text>
</svg>
`;
}

function renderPackageJson(name: string) {
  return `${JSON.stringify(
    {
      name,
      version: '1.0.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'prisma generate && next build',
        start: 'next start',
        lint: 'next lint',
        typecheck: 'tsc --noEmit',
        postinstall: 'prisma generate',
        'db:push': 'prisma db push',
        'db:studio': 'prisma studio',
        'db:seed': 'tsx prisma/seed.ts',
      },
      dependencies: {
        '@prisma/client': '^5.22.0',
        next: '^14.2.30',
        react: '^18.3.1',
        'react-dom': '^18.3.1',
      },
      devDependencies: {
        '@types/node': '^20.17.46',
        '@types/react': '^18.3.18',
        '@types/react-dom': '^18.3.5',
        autoprefixer: '^10.4.20',
        eslint: '^8.57.1',
        'eslint-config-next': '^14.2.30',
        postcss: '^8.5.3',
        prisma: '^5.22.0',
        tailwindcss: '^3.4.17',
        tsx: '^4.19.3',
        typescript: '^5.8.3',
      },
    },
    null,
    2
  )}\n`;
}

const TS_CONFIG = `${JSON.stringify(
  {
    compilerOptions: {
      target: 'es2022',
      lib: ['dom', 'dom.iterable', 'es2022'],
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: 'esnext',
      moduleResolution: 'bundler',
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: 'preserve',
      incremental: true,
      plugins: [{ name: 'next' }],
      paths: { '@/*': ['./src/*'] },
    },
    include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
    exclude: ['node_modules'],
  },
  null,
  2
)}\n`;

const NEXT_CONFIG = `/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
`;

const POSTCSS_CONFIG = `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`;

const GITIGNORE = `node_modules
.next
.env
.env*.local
*.tsbuildinfo
next-env.d.ts
`;

function renderEnvExample(name: string) {
  return `# PostgreSQL connection string
DATABASE_URL="postgresql://user:password@localhost:5432/${name}"

# Public address of the site, used for links in search results and the sitemap
NEXT_PUBLIC_SITE_URL="http://localhost:3000"

# Sign-in for /dashboard and the data API. Required in production.
ADMIN_USER="admin"
ADMIN_PASSWORD=""
`;
}

function renderReadme(blueprint: Blueprint, site: SiteSpec, models: ResolvedModel[]) {
  const pages = site.content.pages.map((page) => `| \`${page.route}\` | ${page.name} |`).join('\n');
  const collections = models.map((model) => `| ${model.label} | \`${DASHBOARD_ROUTE}/${model.slug}\` | \`/api/${model.slug}\` |`).join('\n');
  return `# ${site.content.name}

${blueprint.description}

Built with Next.js, TypeScript, Tailwind CSS, and Prisma.

## Run it

\`\`\`bash
npm install
cp .env.example .env   # set DATABASE_URL
npm run db:push
npm run db:seed        # optional starter records
npm run dev
\`\`\`

## Pages

| Route | Page |
| --- | --- |
${pages}

## Dashboard

\`/dashboard\` manages the records below. In production it asks for \`ADMIN_USER\` and \`ADMIN_PASSWORD\`,
and stays closed until a password is set. Messages and orders sent from the site arrive in the inbox.

| Records | Page | API |
| --- | --- | --- |
${collections}

## Change the site

- **Text, images, and section order:** \`${SITE_CONTENT_FILE}\`
- **Colours, type, and spacing:** the variables at the top of \`${GLOBAL_STYLES_FILE}\`
- **Fonts:** \`src/app/layout.tsx\`
- **Data:** \`prisma/schema.prisma\` together with \`${MODELS_FILE}\`

Prices, services, and starter records are sample content. Check them before going live.

## Deploy

Import the repository into Vercel or any Node.js host and add the variables from \`.env.example\`.
`;
}

/** Turns a designed blueprint into a complete Next.js project. The same blueprint always gives the same files. */
export function renderSiteProject(blueprint: Blueprint): GeneratedFile[] {
  const { site } = blueprint;
  if (!site) {
    throw new Error('The blueprint has no designed site to render.');
  }

  const models = resolveModels(blueprint);
  const files = new Map<string, GeneratedFile>();
  const add = (path: string, content: string, description: string, source: GeneratedFile['source'] = 'template') =>
    files.set(path, { path, content, source, description });

  for (const [path, content] of Object.entries(SITE_KIT)) {
    add(path, content, 'Site kit');
  }

  add('package.json', renderPackageJson(blueprint.projectName), 'Dependencies and scripts');
  add('tsconfig.json', TS_CONFIG, 'TypeScript configuration');
  add('next.config.js', NEXT_CONFIG, 'Next.js configuration');
  add('postcss.config.js', POSTCSS_CONFIG, 'PostCSS configuration');
  add('.eslintrc.json', `${JSON.stringify({ extends: 'next/core-web-vitals' }, null, 2)}\n`, 'ESLint configuration');
  add('.gitignore', GITIGNORE, 'Ignored files');
  add('.env.example', renderEnvExample(blueprint.projectName), 'Environment variables');
  add('README.md', renderReadme(blueprint, site, models), 'Setup guide');

  add(GLOBAL_STYLES_FILE, SITE_KIT[GLOBAL_STYLES_FILE].replace('/* THEME */', () => renderThemeCss(site.theme, site.content.language)), 'Theme and base styles', 'hybrid');
  add('src/app/layout.tsx', renderLayout(site), 'Root layout and fonts', 'hybrid');
  add('src/app/icon.svg', renderIcon(site), 'Site icon');
  add(SITE_CONTENT_FILE, `import type { SiteContent } from './types';\n\nexport const site: SiteContent = ${toSource(site.content)};\n`, 'All copy and imagery', 'ai');
  add('src/content/sample-data.ts', renderSampleData(models, site), 'Starter records', 'ai');

  for (const page of blueprint.pages.filter(isPublicPage)) {
    if (site.content.pages.some((entry) => entry.route === page.route)) {
      add(getGeneratedPageFilePath(page.route), renderContentPage(page.route), page.description);
    }
  }

  const { overview } = site.content.labels.workspace;
  add(getGeneratedPageFilePath(DASHBOARD_ROUTE), renderWorkspacePage(overview), 'Dashboard');
  for (const model of models) {
    add(getGeneratedPageFilePath(`${DASHBOARD_ROUTE}/${model.slug}`), renderWorkspacePage(model.label, model.slug), `${model.name} records`);
    add(`src/app/api/${model.slug}/route.ts`, renderRoute(model.name, false), `${model.name} collection API`);
    add(`src/app/api/${model.slug}/[id]/route.ts`, renderRoute(model.name, true), `${model.name} record API`);
  }

  add(MODELS_FILE, renderModelsFile(models, site), 'Data model descriptions');
  add('prisma/schema.prisma', renderPrismaSchema(models), 'Database schema');
  add('prisma/seed.ts', renderSeed(models), 'Seed script');

  return [...files.values()].sort((left, right) => left.path.localeCompare(right.path));
}
