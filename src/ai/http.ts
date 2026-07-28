import { AIModelRef, AIProvider, AIProviderError } from './types';

const PROVIDER_LABELS: Record<AIProvider, string> = {
  [AIProvider.GEMINI]: 'Gemini',
  [AIProvider.GROQ]: 'Groq',
  [AIProvider.OPENROUTER]: 'OpenRouter',
  [AIProvider.VERCEL]: 'Vercel AI Gateway',
  [AIProvider.CLOUDFLARE]: 'Cloudflare',
};

const MAX_RETRY_AFTER_MS = 6 * 60 * 60 * 1000;

function parseRetryAfter(response: Response, body: string) {
  const header = Number.parseFloat(response.headers.get('retry-after') ?? '');
  // Gemini reports the wait inside the body as "retryDelay": "31s".
  const bodyDelay = Number.parseFloat(body.match(/"retryDelay":\s*"([\d.]+)s"/)?.[1] ?? '');
  const seconds = Number.isFinite(header) ? header : bodyDelay;
  let waitMs = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;

  // A spent daily allowance does not recover in a minute, whatever the suggested delay says.
  if (/per\s?day|PerDay|free-models-per-day|daily|free allocation/i.test(body)) {
    waitMs = Math.max(waitMs ?? 0, 60 * 60 * 1000);
  }

  return waitMs === null ? null : Math.min(waitMs, MAX_RETRY_AFTER_MS);
}

/** Shared POST helper: one place for timeouts, cancellation, and error classification. */
export async function postJson(
  ref: AIModelRef,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal
) {
  const label = `${PROVIDER_LABELS[ref.provider]} (${ref.model})`;
  const timeout = AbortSignal.timeout(ref.timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => 'Unable to read error body');
      const isLimit =
        response.status === 429 ||
        response.status === 402 ||
        /quota exceeded|resource exhausted|rate_limit|too many requests/i.test(errorBody);

      throw new AIProviderError(
        ref.provider,
        response.status,
        isLimit,
        isLimit,
        isLimit || response.status >= 500,
        `${label} API error ${response.status}: ${errorBody.slice(0, 400)}`,
        undefined,
        isLimit ? parseRetryAfter(response, errorBody) : null
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof AIProviderError) {
      throw error;
    }

    throw new AIProviderError(
      ref.provider,
      null,
      false,
      false,
      true,
      `${label} network error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error
    );
  }
}

export function emptyResponseError(ref: AIModelRef, data: unknown) {
  return new AIProviderError(
    ref.provider,
    null,
    false,
    false,
    true,
    `${PROVIDER_LABELS[ref.provider]} (${ref.model}) returned an empty response: ${JSON.stringify(data).slice(0, 300)}`
  );
}
