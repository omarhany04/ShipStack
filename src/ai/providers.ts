import { AIProvider } from './types';
import { getGatewayToken } from './vercel-token';

interface ProviderDefinition {
  label: string;
  /** Environment variable that holds the key. */
  keyEnv: string;
  /** Other variables the provider cannot work without. */
  requiredEnv?: string[];
  getBaseUrl: () => string;
  /** The provider documents free access without a key, at a lower limit per address. */
  allowsAnonymous?: boolean;
  /** Off for endpoints where only some models accept response_format. */
  jsonMode?: boolean;
  headers?: Record<string, string>;
}

function readEnv(name: string) {
  return process.env[name]?.trim() ?? '';
}

function baseUrl(envName: string, fallback: string) {
  return () => readEnv(envName) || fallback;
}

/** Every provider except Gemini speaks the OpenAI chat completions protocol, so an entry here is all it needs. */
export const PROVIDERS: Record<AIProvider, ProviderDefinition> = {
  [AIProvider.GEMINI]: {
    label: 'Gemini',
    keyEnv: 'GEMINI_API_KEY',
    getBaseUrl: baseUrl('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'),
  },
  [AIProvider.GROQ]: {
    label: 'Groq',
    keyEnv: 'GROQ_API_KEY',
    getBaseUrl: baseUrl('GROQ_BASE_URL', 'https://api.groq.com/openai/v1'),
  },
  [AIProvider.OPENROUTER]: {
    label: 'OpenRouter',
    keyEnv: 'OPENROUTER_API_KEY',
    getBaseUrl: baseUrl('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1'),
    headers: { 'X-Title': 'ShipStack' },
  },
  [AIProvider.VERCEL]: {
    label: 'Vercel AI Gateway',
    keyEnv: 'AI_GATEWAY_API_KEY',
    getBaseUrl: baseUrl('AI_GATEWAY_BASE_URL', 'https://ai-gateway.vercel.sh/v1'),
    jsonMode: false,
  },
  [AIProvider.CLOUDFLARE]: {
    label: 'Cloudflare',
    keyEnv: 'CLOUDFLARE_API_TOKEN',
    requiredEnv: ['CLOUDFLARE_ACCOUNT_ID'],
    getBaseUrl: () => `https://api.cloudflare.com/client/v4/accounts/${readEnv('CLOUDFLARE_ACCOUNT_ID')}/ai/v1`,
    jsonMode: false,
  },
  [AIProvider.MISTRAL]: {
    label: 'Mistral',
    keyEnv: 'MISTRAL_API_KEY',
    getBaseUrl: baseUrl('MISTRAL_BASE_URL', 'https://api.mistral.ai/v1'),
  },
  [AIProvider.SAMBANOVA]: {
    label: 'SambaNova',
    keyEnv: 'SAMBANOVA_API_KEY',
    getBaseUrl: baseUrl('SAMBANOVA_BASE_URL', 'https://api.sambanova.ai/v1'),
    jsonMode: false,
  },
  [AIProvider.CEREBRAS]: {
    label: 'Cerebras',
    keyEnv: 'CEREBRAS_API_KEY',
    getBaseUrl: baseUrl('CEREBRAS_BASE_URL', 'https://api.cerebras.ai/v1'),
  },
  [AIProvider.HUGGINGFACE]: {
    label: 'Hugging Face',
    keyEnv: 'HF_TOKEN',
    getBaseUrl: baseUrl('HF_BASE_URL', 'https://router.huggingface.co/v1'),
    jsonMode: false,
  },
  [AIProvider.OVH]: {
    label: 'OVHcloud',
    keyEnv: 'OVH_AI_ENDPOINTS_ACCESS_TOKEN',
    getBaseUrl: baseUrl('OVH_BASE_URL', 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1'),
    jsonMode: false,
  },
  [AIProvider.KILO]: {
    label: 'Kilo',
    keyEnv: 'KILO_API_KEY',
    getBaseUrl: baseUrl('KILO_BASE_URL', 'https://api.kilo.ai/api/gateway'),
    allowsAnonymous: true,
    jsonMode: false,
  },
};

export function getProviderKey(provider: AIProvider) {
  return provider === AIProvider.VERCEL ? getGatewayToken() : readEnv(PROVIDERS[provider].keyEnv);
}

export function isProviderConfigured(provider: AIProvider) {
  const { requiredEnv = [], allowsAnonymous } = PROVIDERS[provider];
  return requiredEnv.every((name) => readEnv(name)) && Boolean(allowsAnonymous || getProviderKey(provider));
}
