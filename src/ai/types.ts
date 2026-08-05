export enum AIProvider {
  GEMINI = 'gemini',
  GROQ = 'groq',
  OPENROUTER = 'openrouter',
  VERCEL = 'vercel',
  CLOUDFLARE = 'cloudflare',
  MISTRAL = 'mistral',
  SAMBANOVA = 'sambanova',
  CEREBRAS = 'cerebras',
  HUGGINGFACE = 'huggingface',
  OVH = 'ovh',
  KILO = 'kilo',
}

export enum AITask {
  BLUEPRINT_GENERATION = 'blueprint_generation',
  CODE_FIX = 'code_fix',
  CHAT_ASSISTANT = 'chat_assistant',
  SITE_DESIGN = 'site_design',
  SITE_EDIT = 'site_edit',
  IMAGE_ANALYSIS = 'image_analysis',
}

export interface AIModelRef {
  key: string;
  provider: AIProvider;
  model: string;
  timeoutMs: number;
  maxRequestTokens?: number;
  maxOutputTokens?: number;
  vision: boolean;
  extraBody?: Record<string, unknown>;
}

export interface AIImageInput {
  mimeType: string;
  /** Base64 payload without the data URL prefix. */
  data: string;
}

export interface AIRequest {
  task: AITask;
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  expectJson?: boolean;
  context?: Record<string, unknown>;
  images?: AIImageInput[];
  /** Set to false when identical prompts should still produce different results. */
  useCache?: boolean;
  /** Returns a problem description when the parsed output is unusable, so the next model is tried. */
  validate?: (parsed: unknown) => string | null;
  /** Total time budget across every model in the chain. */
  deadlineMs?: number;
}

export interface AIResponse {
  provider: AIProvider;
  model: string;
  task: AITask;
  raw: string;
  parsed: unknown | null;
  latencyMs: number;
  fromCache: boolean;
  timestamp: number;
}

export interface AIProviderClient {
  readonly provider: AIProvider;
  complete(
    request: AIRequest,
    model: AIModelRef,
    signal?: AbortSignal
  ): Promise<AIProviderRawResponse>;
}

export interface AIProviderRawResponse {
  content: string;
  finishReason?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface ProviderHealthState {
  provider: AIProvider;
  isAvailable: boolean;
  disabledUntil: number | null;
  consecutiveFailures: number;
  lastError: string | null;
  lastErrorTimestamp: number | null;
  totalRequests: number;
  totalFailures: number;
}

export interface ModelHealthState {
  key: string;
  provider: AIProvider;
  model: string;
  disabledUntil: number | null;
  consecutiveFailures: number;
  lastError: string | null;
  totalRequests: number;
  totalFailures: number;
}

export class AIProviderError extends Error {
  constructor(
    public readonly provider: AIProvider,
    public readonly statusCode: number | null,
    public readonly isQuotaError: boolean,
    public readonly isRateLimitError: boolean,
    public readonly isRetryable: boolean,
    message: string,
    public readonly originalError?: unknown,
    public readonly retryAfterMs: number | null = null
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}

export class AIOrchestrationError extends Error {
  constructor(
    public readonly task: AITask,
    public readonly attemptedProviders: AIProvider[],
    message: string
  ) {
    super(message);
    this.name = 'AIOrchestrationError';
  }
}

export interface AILogEntry {
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'debug';
  provider?: AIProvider;
  task?: AITask;
  message: string;
  meta?: Record<string, unknown>;
}
