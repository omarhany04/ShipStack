import { emptyResponseError, postJson } from './http';
import { getProviderKey, PROVIDERS } from './providers';
import {
  AIModelRef,
  AIProvider,
  AIProviderClient,
  AIProviderRawResponse,
  AIRequest,
} from './types';

/** One client for every provider that speaks the OpenAI chat completions protocol. */
export class OpenAICompatibleClient implements AIProviderClient {
  constructor(readonly provider: AIProvider) {}

  async complete(
    request: AIRequest,
    ref: AIModelRef,
    signal?: AbortSignal
  ): Promise<AIProviderRawResponse> {
    const { getBaseUrl, headers, jsonMode } = PROVIDERS[this.provider];
    const apiKey = getProviderKey(this.provider);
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
      `${getBaseUrl()}/chat/completions`,
      { ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}), ...headers },
      {
        model: ref.model,
        messages: [
          ...(request.systemPrompt ? [{ role: 'system', content: request.systemPrompt }] : []),
          { role: 'user', content: userContent },
        ],
        temperature: request.temperature ?? 0.7,
        max_tokens: Math.min(request.maxTokens ?? 4096, ref.maxOutputTokens ?? Infinity),
        stream: false,
        ...(request.expectJson && jsonMode !== false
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
