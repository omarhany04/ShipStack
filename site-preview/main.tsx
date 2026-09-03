import { createRoot, type Root } from 'react-dom/client';
import { site } from '@/content/site';
import { models, workspaceNavigation } from '@/lib/models';
import type { SitePreview } from '../src/generator/site/preview';
import styles from 'site-kit.css';
import { serveApi } from './api';
import { resetRecords } from './shims/prisma';
import { getPathname, goBack, navigate } from './shims/navigation';

/** The frame is sandboxed without an origin, so browser storage is replaced by memory. */
function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}
Object.defineProperty(window, 'localStorage', { value: createStorage() });

const style = document.head.appendChild(document.createElement('style'));
let root: Root | null = null;
let version = 0;

function loadFonts(url: string) {
  if (document.querySelector(`link[href="${CSS.escape(url)}"]`)) {
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.crossOrigin = 'anonymous';
  link.href = url;
  document.head.append(link);
}

async function show(preview: SitePreview, requested?: string) {
  for (const key of Object.keys(site)) {
    delete (site as unknown as Record<string, unknown>)[key];
  }
  Object.assign(site, preview.content);
  models.splice(0, models.length, ...preview.models);
  workspaceNavigation.splice(0, workspaceNavigation.length, ...preview.navigation);
  resetRecords(preview.samples);

  loadFonts(preview.fontsUrl);
  style.textContent = styles.replace(/\.theme-slot\s*\{[^}]*\}/, () => preview.themeCss);
  document.documentElement.lang = site.language;
  document.documentElement.dir = site.direction;

  const route = requested ?? getPathname();
  const isKnown = route.startsWith('/dashboard') || site.pages.some((page) => page.route === route);
  const target = isKnown ? route : '/';
  if (target !== getPathname()) {
    navigate(target, { replace: true });
  }

  // Some components read the content when they load, so they load after it is in place.
  const { App } = await import('./App');
  root ??= createRoot(document.getElementById('root') as HTMLElement);
  version += 1;
  root.render(<App key={version} />);
}

window.addEventListener('message', (event: MessageEvent<{ type?: string; preview?: SitePreview; route?: string } | null>) => {
  if (event.source !== window.parent) {
    return;
  }
  const message = event.data;
  if (message?.type === 'site-preview:show' && message.preview) {
    void show(message.preview, message.route);
  } else if (message?.type === 'site-preview:navigate' && message.route) {
    navigate(message.route);
  } else if (message?.type === 'site-preview:back') {
    goBack();
  }
});

document.addEventListener(
  'click',
  (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="http"]') : null;
    if (link) {
      link.target = '_blank';
      link.rel = 'noopener';
    }
  },
  true
);

serveApi();
window.parent.postMessage({ type: 'site-preview:ready' }, '*');
