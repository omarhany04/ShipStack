// Bundles the site kit into one script that shows any generated site inside a sandboxed frame,
// so a preview starts at once instead of installing and running the whole project.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kitDirectory = path.join(root, 'site-kit');
const shims = path.join(root, 'site-preview/shims');
const outputDirectory = path.join(root, 'public/site-preview');

const ALIASES = {
  '@/content/site': path.join(shims, 'site.ts'),
  '@/lib/models': path.join(shims, 'models.ts'),
  '@/lib/prisma': path.join(shims, 'prisma.ts'),
  'next/link': path.join(shims, 'link.tsx'),
  'next/navigation': path.join(shims, 'navigation.ts'),
  'next/server': path.join(shims, 'server.ts'),
};

async function compileStyles() {
  const file = path.join(kitDirectory, 'app/globals.css');
  const source = (await readFile(file, 'utf8')).replace('/* THEME */', '.theme-slot { --slot: 1; }');
  const { outputFiles } = await build({ entryPoints: [path.join(kitDirectory, 'tailwind.config.ts')], format: 'esm', write: false });
  const { default: config } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  const plugins = [
    tailwindcss({
      ...config,
      content: [`${kitDirectory}/**/*.tsx`, `${root}/site-preview/**/*.tsx`].map((entry) => entry.replaceAll('\\', '/')),
    }),
    autoprefixer(),
  ];
  return (await postcss(plugins).process(source, { from: file })).css;
}

const kitPlugin = {
  name: 'site-kit',
  setup(bundle) {
    bundle.onResolve({ filter: /^(@\/|next\/)/ }, async ({ path: name, resolveDir }) => {
      if (ALIASES[name]) {
        return { path: ALIASES[name] };
      }
      return bundle.resolve(`./${name.replace('@/', '')}`, { resolveDir: kitDirectory, kind: 'import-statement' });
    });
    bundle.onResolve({ filter: /^site-kit\.css$/ }, () => ({ path: 'site-kit.css', namespace: 'styles' }));
    bundle.onLoad({ filter: /.*/, namespace: 'styles' }, async () => ({ contents: await compileStyles(), loader: 'text' }));
  },
};

await mkdir(outputDirectory, { recursive: true });
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ['site-preview/main.tsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  jsx: 'automatic',
  tsconfigRaw: {},
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [kitPlugin],
  write: false,
});
// One file: a sandboxed frame may not be allowed to load a second one from a local address.
const script = outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Site preview</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="preconnect" href="https://images.unsplash.com" />
  </head>
  <body>
    <div id="root"></div>
    <script>${script}</script>
  </body>
</html>
`;
await writeFile(path.join(outputDirectory, 'index.html'), page);
console.log(`Bundled the site preview (${Math.round(page.length / 1024)} KB).`);
