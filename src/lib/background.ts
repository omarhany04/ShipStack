interface VercelRequestContext {
  get?: () => { waitUntil?: (work: Promise<unknown>) => void } | undefined;
}

/**
 * Vercel freezes a server as soon as its response is sent. Work that nobody waits for would stop halfway,
 * and a half-finished database write keeps its connection until the pool is empty. This asks Vercel to
 * stay awake until the work is done. Elsewhere the server keeps running anyway.
 */
export function runInBackground(work: Promise<unknown>) {
  const settled = work.catch(() => {});
  const context = (globalThis as Record<symbol, VercelRequestContext | undefined>)[Symbol.for('@vercel/request-context')];
  context?.get?.()?.waitUntil?.(settled);
}
