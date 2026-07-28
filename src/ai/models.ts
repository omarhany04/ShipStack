import { AIModelRef, AIProvider, AIRequest, AITask } from './types';
import { getGatewayToken } from './vercel-token';

/**
 * Model catalog. Every provider retires free models regularly, so each task walks a long chain
 * instead of depending on one model per provider. Retired models are skipped automatically
 * (see ModelHealthManager), which keeps an outdated entry harmless.
 */
interface ModelSpec {
  model: string;
  timeoutMs: number;
  /** Hard cap for prompt + completion tokens in one request (free-tier tokens per minute). */
  maxRequestTokens?: number;
  maxOutputTokens?: number;
  vision?: boolean;
  /** Extra body fields for OpenAI-compatible endpoints. */
  extraBody?: Record<string, unknown>;
}

const GROQ_FREE_TOKENS_PER_MINUTE = 8_000;
/** A capped model is still worth asking when it has at least this much room to answer. */
const MIN_USEFUL_OUTPUT_TOKENS = 4_500;
const TOKEN_ESTIMATE_MARGIN = 300;

const CATALOG: Record<AIProvider, ModelSpec[]> = {
  [AIProvider.GEMINI]: [
    { model: 'gemini-3.8-flash', timeoutMs: 75_000, vision: true },
    { model: 'gemini-4-hydrogen', timeoutMs: 75_000, vision: true },
    { model: 'gemini-3.7-flash', timeoutMs: 75_000, vision: true },
    { model: 'gemini-3.6-flash', timeoutMs: 75_000, vision: true },
    { model: 'gemini-3.5-flash', timeoutMs: 75_000, vision: true },
    { model: 'gemini-3-flash-preview', timeoutMs: 75_000, vision: true },
    { model: 'gemini-3.5-flash-lite', timeoutMs: 60_000, vision: true },
    { model: 'gemini-flash-lite-latest', timeoutMs: 60_000, vision: true },
    { model: 'gemini-3.1-flash-lite', timeoutMs: 60_000, vision: true },
    { model: 'gemini-3.1-flash-lite-preview', timeoutMs: 60_000, vision: true },
    { model: 'gemini-2.5-flash-lite', timeoutMs: 60_000, vision: true },
    { model: 'gemma-4-31b-it', timeoutMs: 75_000, vision: true, maxOutputTokens: 32_768 },
    { model: 'gemma-4-26b-a4b-it', timeoutMs: 75_000, vision: true, maxOutputTokens: 32_768 },
  ],
  [AIProvider.GROQ]: [
    {
      model: 'openai/gpt-oss-120b',
      timeoutMs: 45_000,
      maxRequestTokens: GROQ_FREE_TOKENS_PER_MINUTE,
      extraBody: { reasoning_effort: 'low' },
    },
    {
      model: 'qwen/qwen3.8-27b',
      timeoutMs: 45_000,
      maxRequestTokens: GROQ_FREE_TOKENS_PER_MINUTE,
    },
    {
      model: 'openai/gpt-oss-20b',
      timeoutMs: 30_000,
      maxRequestTokens: GROQ_FREE_TOKENS_PER_MINUTE,
      extraBody: { reasoning_effort: 'low' },
    },
  ],
  [AIProvider.OPENROUTER]: [
    { model: 'z-ai/glm-5.3:free', timeoutMs: 90_000 },
    { model: 'prime-intellect/intellect-4:free', timeoutMs: 90_000 },
    { model: 'nvidia/nemotron-3.5-super-vl:free', timeoutMs: 90_000, vision: true },
    { model: 'nvidia/nemotron-3.5-lightning:free', timeoutMs: 90_000 },
    { model: 'particle-ai/particle-1:free', timeoutMs: 90_000, vision: true },
    { model: 'google/gemma-4-31b-it:free', timeoutMs: 90_000, vision: true },
    { model: 'google/gemma-4-26b-a4b-it:free', timeoutMs: 90_000, vision: true },
  ],
  [AIProvider.CLOUDFLARE]: [
    { model: '@cf/openai/gpt-oss-120b', timeoutMs: 60_000, extraBody: { reasoning_effort: 'low' } },
    { model: '@cf/mistralai/mistral-small-3.1-24b-instruct', timeoutMs: 60_000 },
    { model: '@cf/google/gemma-4-26b-a4b-it', timeoutMs: 75_000 },
    { model: '@cf/openai/gpt-oss-20b', timeoutMs: 45_000, extraBody: { reasoning_effort: 'low' } },
  ],
  // Covered by the free monthly AI Gateway credit, so only models with a low token price.
  [AIProvider.VERCEL]: [
    { model: 'deepseek/deepseek-v4.1-flash-1214', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'none' } } },
    { model: 'minimax/minimax-m3.1-flash', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'low' } } },
    { model: 'openai/gpt-5-mini', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'minimal' } } },
    { model: 'mistral/mistral-large-3', timeoutMs: 75_000, vision: true },
    { model: 'meta/muse-glimmer-1.5', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'low' } } },
    { model: 'tencent/hy4.1-flash', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'none' } } },
    { model: 'alibaba/qwen3.7-flash', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'none' } } },
    { model: 'google/gemini-2.5-flash-lite', timeoutMs: 75_000, vision: true, extraBody: { reasoning: { effort: 'none' } } },
  ],
};

const G = AIProvider.GEMINI;
const Q = AIProvider.GROQ;
const O = AIProvider.OPENROUTER;
const V = AIProvider.VERCEL;
const C = AIProvider.CLOUDFLARE;

type Route = Array<[AIProvider, string]>;

/** Best writing and structure first. Used for blueprints, site copy, and edits. */
const QUALITY_ROUTE: Route = [
  [G, 'gemini-3.8-flash'],
  [V, 'deepseek/deepseek-v4.1-flash-1214'],
  [G, 'gemini-3.6-flash'],
  [G, 'gemini-3.5-flash-lite'],
  [V, 'minimax/minimax-m3.1-flash'],
  [G, 'gemini-3-flash-preview'],
  [G, 'gemini-flash-lite-latest'],
  [V, 'openai/gpt-5-mini'],
  [C, '@cf/openai/gpt-oss-120b'],
  [Q, 'openai/gpt-oss-120b'],
  [G, 'gemini-3.1-flash-lite'],
  [V, 'mistral/mistral-large-3'],
  [V, 'meta/muse-glimmer-1.5'],
  [Q, 'qwen/qwen3.8-27b'],
  [G, 'gemini-3.5-flash'],
  [V, 'tencent/hy4.1-flash'],
  [V, 'alibaba/qwen3.7-flash'],
  [C, '@cf/mistralai/mistral-small-3.1-24b-instruct'],
  [C, '@cf/google/gemma-4-26b-a4b-it'],
  [G, 'gemini-4-hydrogen'],
  [G, 'gemini-3.7-flash'],
  [G, 'gemini-3.1-flash-lite-preview'],
  [O, 'z-ai/glm-5.3:free'],
  [O, 'prime-intellect/intellect-4:free'],
  [G, 'gemini-2.5-flash-lite'],
  [O, 'nvidia/nemotron-3.5-super-vl:free'],
  [O, 'nvidia/nemotron-3.5-lightning:free'],
  [O, 'particle-ai/particle-1:free'],
  [G, 'gemma-4-31b-it'],
  [G, 'gemma-4-26b-a4b-it'],
  [O, 'google/gemma-4-31b-it:free'],
  [O, 'google/gemma-4-26b-a4b-it:free'],
  [Q, 'openai/gpt-oss-20b'],
  [C, '@cf/openai/gpt-oss-20b'],
];

/** Low latency first. Keeps the quality models free for generation work. */
const FAST_ROUTE: Route = [
  [Q, 'openai/gpt-oss-20b'],
  [G, 'gemini-3.1-flash-lite'],
  [G, 'gemini-3.5-flash-lite'],
  [G, 'gemini-3.1-flash-lite-preview'],
  [G, 'gemini-flash-lite-latest'],
  [G, 'gemini-2.5-flash-lite'],
  [V, 'google/gemini-2.5-flash-lite'],
  [Q, 'openai/gpt-oss-120b'],
  [Q, 'qwen/qwen3.8-27b'],
  [G, 'gemma-4-26b-a4b-it'],
  [O, 'nvidia/nemotron-3.5-super-vl:free'],
  [O, 'nvidia/nemotron-3.5-lightning:free'],
];

const TASK_ROUTES: Record<AITask, Route> = {
  [AITask.BLUEPRINT_GENERATION]: QUALITY_ROUTE,
  [AITask.SITE_DESIGN]: QUALITY_ROUTE,
  [AITask.SITE_EDIT]: QUALITY_ROUTE,
  [AITask.CODE_FIX]: QUALITY_ROUTE,
  [AITask.IMAGE_ANALYSIS]: FAST_ROUTE,
  [AITask.CHAT_ASSISTANT]: FAST_ROUTE,
};

const LEGACY_MODEL_ENV: Array<[AIProvider, string]> = [
  [G, 'GEMINI_MODEL'],
  [Q, 'GROQ_MODEL'],
  [O, 'OPENROUTER_MODEL'],
];

const API_KEY_ENV: Record<AIProvider, string> = {
  [AIProvider.GEMINI]: 'GEMINI_API_KEY',
  [AIProvider.GROQ]: 'GROQ_API_KEY',
  [AIProvider.OPENROUTER]: 'OPENROUTER_API_KEY',
  [AIProvider.VERCEL]: 'AI_GATEWAY_API_KEY',
  [AIProvider.CLOUDFLARE]: 'CLOUDFLARE_API_TOKEN',
};

export function isProviderConfigured(provider: AIProvider) {
  if (provider === AIProvider.VERCEL) {
    return Boolean(getGatewayToken());
  }

  if (provider === AIProvider.CLOUDFLARE && !process.env.CLOUDFLARE_ACCOUNT_ID?.trim()) {
    return false;
  }

  return Boolean(process.env[API_KEY_ENV[provider]]?.trim());
}

export function getModelKey(provider: AIProvider, model: string) {
  return `${provider}:${model}`;
}

function toModelRef(provider: AIProvider, model: string): AIModelRef {
  const spec = CATALOG[provider].find((entry) => entry.model === model);
  return {
    key: getModelKey(provider, model),
    provider,
    model,
    timeoutMs: spec?.timeoutMs ?? 75_000,
    maxRequestTokens:
      spec?.maxRequestTokens ??
      (provider === AIProvider.GROQ ? GROQ_FREE_TOKENS_PER_MINUTE : undefined),
    maxOutputTokens: spec?.maxOutputTokens,
    vision: spec?.vision ?? false,
    extraBody: spec?.extraBody,
  };
}

/** AI_MODEL_CHAIN="gemini:gemini-3.8-flash,groq:openai/gpt-oss-120b" is tried before the defaults. */
function getPreferredRoute(): Route {
  return (process.env.AI_MODEL_CHAIN ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry): Route => {
      const separator = entry.indexOf(':');
      const provider = entry.slice(0, separator) as AIProvider;
      const model = entry.slice(separator + 1).trim();
      return separator > 0 && model && Object.values(AIProvider).includes(provider)
        ? [[provider, model]]
        : [];
    });
}

/** GEMINI_MODEL / GROQ_MODEL / OPENROUTER_MODEL stay supported as extra fallbacks. */
function getLegacyRoute(): Route {
  return LEGACY_MODEL_ENV.flatMap(([provider, envName]): Route => {
    const model = process.env[envName]?.trim();
    return model ? [[provider, model]] : [];
  });
}

/** Rough on purpose: Latin text averages ~4 characters per token, Arabic and CJK far fewer. */
export function estimateTokens(text: string) {
  let wide = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) > 0x2ff) {
      wide += 1;
    }
  }

  return Math.ceil((text.length - wide) / 3.6 + wide / 1.8);
}

/** Lowers the output cap so prompt and answer together stay inside the model's token budget. */
function fitToBudget(ref: AIModelRef, promptTokens: number): AIModelRef {
  if (!ref.maxRequestTokens) {
    return ref;
  }

  const room = Math.max(0, ref.maxRequestTokens - promptTokens - TOKEN_ESTIMATE_MARGIN);
  return { ...ref, maxOutputTokens: Math.min(room, ref.maxOutputTokens ?? room) };
}

export function getModelChain(request: AIRequest): AIModelRef[] {
  const promptTokens =
    estimateTokens(request.prompt) + estimateTokens(request.systemPrompt ?? '');
  const wantedTokens = request.maxTokens ?? 4096;
  const needsVision = Boolean(request.images?.length);
  const seen = new Set<string>();

  return [...getPreferredRoute(), ...TASK_ROUTES[request.task], ...getLegacyRoute()]
    .filter(([provider]) => isProviderConfigured(provider))
    .map(([provider, model]) => fitToBudget(toModelRef(provider, model), promptTokens))
    .filter((ref) => {
      if (seen.has(ref.key)) {
        return false;
      }
      seen.add(ref.key);

      if (needsVision && !ref.vision) {
        return false;
      }

      return (
        !ref.maxRequestTokens ||
        (ref.maxOutputTokens ?? 0) >= Math.min(wantedTokens, MIN_USEFUL_OUTPUT_TOKENS)
      );
    });
}
