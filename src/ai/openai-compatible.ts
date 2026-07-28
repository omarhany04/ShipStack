import { getEnvConfig } from '@/config/env';
import { getGatewayToken } from './vercel-token';
import { emptyResponseError, postJson } from './http';
import {
  AIModelRef,
  AIProvider,
  AIProviderClient,
  AIProviderRawResponse,
  AIRequest,
} from './types';

interface OpenAICompatibleOptions {
  provider: Exclude<AIProvider, AIProvider.GEMINI>;
  getConfig: () => { apiKey: string; baseUrl: string };
  headers?: Record<string, string>;
  /** Off for endpoints where only some models accept response_format. */
  jsonMode?: boolean;
}

/** Groq, OpenRouter, Cloudflare, and Vercel AI Gateway all speak the OpenAI chat completions protocol. */
export class OpenAICompatibleClient implements AIProviderClient {
  readonly provider: AIProvider;

  constructor(private readonly options: OpenAICompatibleOptions) {
    this.provider = options.provider;
  }

  async complete(
    request: AIRequest,
    ref: AIModelRef,
    signal?: AbortSignal
  ): Promise<AIProviderRawResponse> {
    const { apiKey, baseUrl } = this.options.getConfig();
    const userContent = request.images?.length
      ? [
          { type: 'text', text: request.prompt },
          ...request.images.map((image) => ({
            type: 'image_url',
            image_url: { url: `data:${image.mimeType};base64,${image.data}` },
          })),
        ]
      : request.prompt;

    const data = await postJson(
      ref,
      `${baseUrl}/chat/completions`,
      { Authorization: `Bearer ${apiKey}`, ...this.options.headers },
      {
        model: ref.model,
        messages: [
          ...(request.systemPrompt ? [{ role: 'system', content: request.systemPrompt }] : []),
          { role: 'user', content: userContent },
        ],
        temperature: request.temperature ?? 0.7,
        max_tokens: Math.min(request.maxTokens ?? 4096, ref.maxOutputTokens ?? Infinity),
        stream: false,
        ...(request.expectJson && this.options.jsonMode !== false
          ? { response_format: { type: 'json_object' } }
          : {}),
        ...ref.extraBody,
      },
      signal
    );

    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    if (!content || typeof content !== 'string') {
      throw emptyResponseError(ref, data);
    }

    return {
      content,
      finishReason: choice.finish_reason ?? undefined,
      usage: data.usage
        ? {
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          }
        : undefined,
    };
  }
}

export const groqClient = new OpenAICompatibleClient({
  provider: AIProvider.GROQ,
  getConfig: () => getEnvConfig().groq,
});

export const openRouterClient = new OpenAICompatibleClient({
  provider: AIProvider.OPENROUTER,
  getConfig: () => getEnvConfig().openRouter,
  headers: { 'X-Title': 'ShipStack' },
});

export const cloudflareClient = new OpenAICompatibleClient({
  provider: AIProvider.CLOUDFLARE,
  getConfig: () => getEnvConfig().cloudflare,
  jsonMode: false,
});

export const vercelGatewayClient = new OpenAICompatibleClient({
  provider: AIProvider.VERCEL,
  getConfig: () => ({ ...getEnvConfig().vercelGateway, apiKey: getGatewayToken() }),
  jsonMode: false,
});
