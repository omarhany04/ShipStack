import { runInBackground } from '@/lib/background';
import { healthManager } from './health';
import { getWaitFromBody } from './http';
import { PROVIDERS } from './providers';
import { AIProvider } from './types';

/**
 * Every server keeps its own cooldowns, but free allowances are shared by all of them. The usage log
 * already records each refused request, so a new server reads the recent ones instead of repeating them.
 */
const REFRESH_MS = 60_000;
const LOOK_BACK_MS = 60 * 60 * 1000;
const MAX_WAIT_MS = 600;
const DEFAULT_LIMIT_MS = 60_000;

let nextSync = 0;
let pending: Promise<void> | null = null;

/** Reads "Gemini (gemini-3.8-flash) API error 429: ..." back into a model and the end of its cooldown. */
export function parseLimit(provider: string, message: string, loggedAt: number) {
  const known = PROVIDERS[provider as AIProvider];
  const [, model, body] = message.match(/^[^(]+\((.+?)\) API error \d+: ([\s\S]*)$/) ?? [];
  return known && model
    ? { key: `${provider}:${model}`, until: loggedAt + (getWaitFromBody(body) ?? DEFAULT_LIMIT_MS) }
    : null;
}

async function readLimits() {
  const { UsageService } = await import('@/lib/services/usage.service');
  for (const entry of await UsageService.getRecentLimits(new Date(Date.now() - LOOK_BACK_MS))) {
    const limit = parseLimit(entry.provider, entry.errorMessage ?? '', entry.createdAt.getTime());
    if (limit && limit.until > Date.now()) {
      healthManager.applyKnownLimit(limit.key, limit.until);
    }
  }
}

/** Never holds a request up for long: a slow database only means the limits arrive a little later. */
export async function syncSharedLimits() {
  if (Date.now() >= nextSync) {
    nextSync = Date.now() + REFRESH_MS;
    pending = readLimits()
      .catch(() => {})
      .finally(() => {
        pending = null;
      });
    runInBackground(pending);
  }
  if (pending) {
    await Promise.race([pending, new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS))]);
  }
}
