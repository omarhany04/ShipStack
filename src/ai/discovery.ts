import { aiLogger } from './logger';
import { getProviderKey, isProviderConfigured, PROVIDERS } from './providers';
import { AIProvider } from './types';

/**
 * OpenRouter and Kilo replace their free models every few weeks. Reading their public lists keeps the
 * chain up to date between releases: anything new and suitable is asked after the known models.
 */
const SOURCES = [AIProvider.OPENROUTER, AIProvider.KILO];
const REFRESH_MS = 6 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8_000;
const MIN_CONTEXT_TOKENS = 100_000;
const MIN_OUTPUT_TOKENS = 16_000;
/** Classifiers, tool routers, translators, and very small models cannot plan a website. */
const UNSUITABLE = /guard|safety|toolcall|translat|embed|rerank|lyria|audio|\bnano\b|-(?:0\.\d|1(?:\.\d)?|2|3|4)b\b/i;

interface ListedModel {
  id?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { input_modalities?: string[]; output_modalities?: string[] };
  top_provider?: { max_completion_tokens?: number | null };
}

export interface DiscoveredModel {
  provider: AIProvider;
  model: string;
  vision: boolean;
}

let discovered: DiscoveredModel[] = [];
let nextRefresh = 0;

export function selectFreeModels(provider: AIProvider, models: ListedModel[]): DiscoveredModel[] {
  return models.flatMap((entry) => {
    const { id, pricing, architecture } = entry;
    const isFree = Number(pricing?.prompt) === 0 && Number(pricing?.completion) === 0;
    const writesText = (architecture?.output_modalities ?? ['text']).every((modality) => modality === 'text');
    const hasRoom =
      (entry.context_length ?? 0) >= MIN_CONTEXT_TOKENS &&
      (entry.top_provider?.max_completion_tokens ?? MIN_OUTPUT_TOKENS) >= MIN_OUTPUT_TOKENS;

    // Names that start with "~" only point at another model in the same list.
    return id && !id.startsWith('~') && isFree && writesText && hasRoom && !UNSUITABLE.test(id)
      ? [{ provider, model: id, vision: Boolean(architecture?.input_modalities?.includes('image')) }]
      : [];
  });
}

async function fetchFreeModels(provider: AIProvider) {
  const key = getProviderKey(provider);
  const response = await fetch(`${PROVIDERS[provider].getBaseUrl()}/models`, {
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`${PROVIDERS[provider].label} model list returned ${response.status}`);
  }
  const body = (await response.json()) as { data?: ListedModel[] };
  return selectFreeModels(provider, body.data ?? []);
}

async function refresh() {
  const results = await Promise.allSettled(SOURCES.filter(isProviderConfigured).map(fetchFreeModels));
  const found = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  if (found.length === 0) {
    nextRefresh = Date.now() + RETRY_MS;
    return;
  }
  discovered = found;
  aiLogger.info(`Found ${found.length} free models in the provider lists`);
}

/** Returns what is known now and refreshes in the background, so no request waits for a list. */
export function getDiscoveredModels() {
  if (Date.now() >= nextRefresh) {
    nextRefresh = Date.now() + REFRESH_MS;
    void refresh();
  }
  return discovered;
}
