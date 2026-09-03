import { useSyncExternalStore } from 'react';

/** Keeps the current page in memory, because the sandboxed frame has no address of its own. */
const listeners = new Set<() => void>();
const history: string[] = [];
let current = '/';

export function getPathname() {
  return current;
}

export function navigate(href: string, options: { replace?: boolean } = {}) {
  const [path, hash] = href.split('#');
  const next = path || current;
  if (next !== current) {
    if (!options.replace) {
      history.push(current);
    }
    current = next;
    listeners.forEach((listener) => listener());
  }
  requestAnimationFrame(() => {
    const target = hash ? document.getElementById(hash) : null;
    if (target) {
      target.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });
}

export function goBack() {
  const previous = history.pop();
  if (previous) {
    navigate(previous, { replace: true });
  }
}

export function usePathname() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getPathname);
}
