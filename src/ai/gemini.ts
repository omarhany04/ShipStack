import { emptyResponseError, postJson } from './http';
import { getProviderKey, PROVIDERS } from './providers';
import {
  AIModelRef,
  AIProvider,
  AIProviderClient,
  AIProviderRawResponse,
  AIRequest,
} from './types';

interface GeminiPart {
  text?: string;
  thought?: boolean;
  inlineData?: { mimeType: string; data: string };
}

export class GeminiClient implements AIProviderClient {
  readonly provider = AIProvider.GEMINI;

  async complete(
    request: AIRequest,
    ref: AIModelRef,
    signal?: AbortSignal
  ): Promise<AIProviderRawResponse> {
    const parts: GeminiPart[] = [
      ...(request.images ?? []).map((image) => ({ inlineData: image })),
      { text: request.prompt },
    ];

    const data = await postJson(
      ref,
      `${PROVIDERS[this.provider].getBaseUrl()}/models/${ref.model}:generateContent`,
      // Sent as a header so the key never ends up in a logged URL.
      { 'x-goog-api-key': getProviderKey(this.provider) },
      {
        ...(request.systemPrompt
          ? { systemInstruction: { parts: [{ text: request.systemPrompt }] } }
          : {}),
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: request.temperature ?? 0.7,
          maxOutputTokens: Math.min(request.maxTokens ?? 4096, ref.maxOutputTokens ?? Infinity),
          ...(request.expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      },
      signal
    );

    const candidate = data?.candidates?.[0];
    const content = ((candidate?.content?.parts ?? []) as GeminiPart[])
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('');

    if (!content) {
      throw emptyResponseError(ref, data);
    }

    return {
      content,
      finishReason: candidate.finishReason ?? undefined,
      usage: data.usageMetadata
        ? {
            promptTokens: data.usageMetadata.promptTokenCount,
            completionTokens: data.usageMetadata.candidatesTokenCount,
            totalTokens: data.usageMetadata.totalTokenCount,
          }
        : undefined,
    };
  }
}
