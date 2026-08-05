import { PROVIDERS } from './providers';
import { AIModelRef, AIProviderError } from './types';

const MAX_RETRY_AFTER_MS = 6 * 60 * 60 * 1000;
const DAILY_LIMIT_WAIT_MS = 60 * 60 * 1000;

function parseRetryAfter(response: Response, body: string) {
  const header = Number.parseFloat(response.headers.get('retry-after') ?? '');
  return Number.isFinite(header) && header > 0 ? clampWait(header * 1000, body) : getWaitFromBody(body);
}

function clampWait(waitMs: number, body: string) {
  // A spent daily allowance does not recover in a minute, whatever the suggested delay says.
  const isDaily = /per\s?day|PerDay|free-models-per-day|daily|free allocation/i.test(body);
  return Math.min(isDaily ? Math.max(waitMs, DAILY_LIMIT_WAIT_MS) : waitMs, MAX_RETRY_AFTER_MS);
}

/** Gemini reports the wait inside the error body as "retryDelay": "31s". */
export function getWaitFromBody(body: string) {
  const seconds = Number.parseFloat(body.match(/"retryDelay":\s*"([\d.]+)s"/)?.[1] ?? '');
  return clampWait(Number.isFinite(seconds) ? seconds * 1000 : 0, body) || null;
}

/** Shared POST helper: one place for timeouts, cancellation, and error classification. */
export async function postJson(
  ref: AIModelRef,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal
) {
  const label = `${PROVIDERS[ref.provider].label} (${ref.model})`;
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
    `${PROVIDERS[ref.provider].label} (${ref.model}) returned an empty response: ${JSON.stringify(data).slice(0, 300)}`
  );
}
