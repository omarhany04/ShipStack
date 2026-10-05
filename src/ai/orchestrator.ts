import { getEnvConfig } from '@/config/env';
import { runInBackground } from '@/lib/background';
import { aiCache } from './cache';
import { GeminiClient } from './gemini';
import { healthManager } from './health';
import { parseModelJson, stripCodeFences } from './json';
import { aiLogger } from './logger';
import { getModelChain } from './models';
import { OpenAICompatibleClient } from './openai-compatible';
import { syncSharedLimits } from './shared-limits';
import {
  AIModelRef,
  AIOrchestrationError,
  AIProvider,
  AIProviderClient,
  AIProviderError,
  AIRequest,
  AIResponse,
  AITask,
} from './types';

const DEFAULT_DEADLINE_MS = 110_000;
/** When a model is still silent after this long, the next one starts alongside it. */
const HEDGE_DELAY_MS = 4_000;
/** With many clients waiting, a second model for the same request would take a place from someone else. */
const BUSY_HEDGE_DELAY_MS = 15_000;
const BUSY_REQUESTS = 24;
const MAX_PARALLEL_ATTEMPTS = 4;
/** When that many are all silent, one more starts after each of these waits instead of waiting for a failure. */
const STALLED_DELAY_MS = 7_000;
/** A model that is silent for this long moves to the back of the queue for later requests. */
const SLOW_AFTER_MS = 25_000;

class AIOrchestrator {
  private clients = new Map<AIProvider, AIProviderClient>(
    Object.values(AIProvider).map((provider) => [
      provider,
      provider === AIProvider.GEMINI ? new GeminiClient() : new OpenAICompatibleClient(provider),
    ])
  );

  async execute(request: AIRequest): Promise<AIResponse> {
    const startedAt = Date.now();
    const useCache = request.useCache !== false && !request.images?.length;
    const cacheKey = aiCache.generateKey(request.task, request.prompt, request.systemPrompt);
    const cached = useCache ? aiCache.get(cacheKey) : null;
    const chain = getModelChain(request);

    if (cached) {
      const response: AIResponse = {
        provider: chain[0]?.provider ?? AIProvider.GEMINI,
        model: 'cache',
        task: request.task,
        raw: cached,
        parsed: request.expectJson ? (parseModelJson(cached)?.value ?? null) : null,
        latencyMs: Date.now() - startedAt,
        fromCache: true,
        timestamp: Date.now(),
      };
      runInBackground(this.logUsageSuccess(response));
      return response;
    }

    if (chain.length === 0) {
      throw new AIOrchestrationError(
        request.task,
        [],
        'No AI model is configured for this request. Set at least one provider key, for example GEMINI_API_KEY.'
      );
    }

    await syncSharedLimits();

    const deadline = startedAt + (request.deadlineMs ?? DEFAULT_DEADLINE_MS);
    const { maxGlobalRetries, retryDelayMs } = getEnvConfig().orchestrator;
    let lastError = 'every model is cooling down';

    for (let round = 0; round <= maxGlobalRetries; round += 1) {
      const available = chain.filter((ref) => healthManager.isAvailable(ref));

      if (available.length > 0) {
        const outcome = await this.runChain(available, request, deadline);
        if ('response' in outcome) {
          if (useCache) {
            aiCache.set(cacheKey, outcome.response.raw);
          }
          return outcome.response;
        }
        lastError = outcome.error;
      }

      const cooldowns = chain.map((ref) => healthManager.getCooldownRemaining(ref));
      const waitMs = Math.max(Math.min(...cooldowns), retryDelayMs) + 250;
      if (round === maxGlobalRetries || Date.now() + waitMs >= deadline) {
        break;
      }

      aiLogger.warn(`All models busy, retrying in ${waitMs}ms`, undefined, request.task);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    throw new AIOrchestrationError(
      request.task,
      [...new Set(chain.map((ref) => ref.provider))],
      `All ${chain.length} AI models failed. Last error: ${lastError}`
    );
  }

  /**
   * Walks the chain in order. A failure moves on immediately; a slow model keeps running while the
   * next one starts, and the first usable answer wins.
   */
  private runChain(
    candidates: AIModelRef[],
    request: AIRequest,
    deadline: number
  ): Promise<{ response: AIResponse } | { error: string }> {
    return new Promise((resolve) => {
      const controller = new AbortController();
      const queue = [...candidates];
      let running = 0;
      let settled = false;
      let lastError = 'time budget exceeded';
      let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

      const finish = (result: { response: AIResponse } | { error: string }) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(hedgeTimer);
        clearTimeout(deadlineTimer);
        controller.abort();
        resolve(result);
      };

      const deadlineTimer = setTimeout(
        () => finish({ error: lastError }),
        Math.max(0, deadline - Date.now())
      );

      const startNext = () => {
        clearTimeout(hedgeTimer);
        if (settled) {
          return;
        }

        // Parallel requests may have found out that a model is overloaded or slow in the meantime.
        const ref = healthManager.pickNext(queue);

        if (!ref) {
          if (running === 0) {
            finish({ error: lastError });
          }
          return;
        }

        queue.splice(queue.indexOf(ref), 1);
        running += 1;
        healthManager.recordStart(ref);
        const slowTimer = setTimeout(() => healthManager.recordSlow(ref), SLOW_AFTER_MS);
        controller.signal.addEventListener('abort', () => clearTimeout(slowTimer));

        void this.callModel(ref, request, controller.signal).finally(() => healthManager.recordEnd(ref)).then(
          (response) => {
            clearTimeout(slowTimer);
            running -= 1;
            if (!settled) {
              healthManager.recordSuccess(ref);
              runInBackground(this.logUsageSuccess(response));
              aiLogger.info(`Request succeeded with ${ref.model}`, ref.provider, request.task, {
                latencyMs: response.latencyMs,
              });
              finish({ response });
            }
          },
          (error) => {
            clearTimeout(slowTimer);
            running -= 1;
            // Requests cancelled because another model answered first are not failures.
            if (settled) {
              return;
            }
            lastError = error instanceof Error ? error.message : 'Unknown error';
            healthManager.recordFailure(ref, error);
            aiLogger.warn(`Model failed: ${lastError}`, ref.provider, request.task);
            if (error instanceof AIProviderError) {
              runInBackground(this.logUsageFailure(error, request.task));
            }
            startNext();
          }
        );

        const isBusy = healthManager.getTotalRunning() > BUSY_REQUESTS;
        const isFull = running >= MAX_PARALLEL_ATTEMPTS;
        if (isBusy && isFull) {
          return;
        }
        hedgeTimer = setTimeout(startNext, isBusy ? BUSY_HEDGE_DELAY_MS : isFull ? STALLED_DELAY_MS : HEDGE_DELAY_MS);
      };

      startNext();
    });
  }

  private async callModel(
    ref: AIModelRef,
    request: AIRequest,
    signal: AbortSignal
  ): Promise<AIResponse> {
    const startedAt = Date.now();
    const raw = await (this.clients.get(ref.provider) as AIProviderClient).complete(request, ref, signal);
    let content = stripCodeFences(raw.content.trim());
    let parsed: unknown = null;

    if (/length|max_tokens/i.test(raw.finishReason ?? '')) {
      throw this.outputError(ref, 'output was cut off before it was complete');
    }

    if (request.expectJson) {
      const result = parseModelJson(raw.content);
      if (!result) {
        throw this.outputError(ref, `invalid JSON starting with "${content.slice(0, 80)}"`);
      }

      const problem = request.validate?.(result.value);
      if (problem) {
        throw this.outputError(ref, problem);
      }

      content = result.text;
      parsed = result.value;
    }

    return {
      provider: ref.provider,
      model: ref.model,
      task: request.task,
      raw: content,
      parsed,
      latencyMs: Date.now() - startedAt,
      fromCache: false,
      timestamp: Date.now(),
    };
  }

  private outputError(ref: AIModelRef, reason: string) {
    return new AIProviderError(
      ref.provider,
      null,
      false,
      false,
      true,
      `${ref.model} returned unusable output: ${reason}`
    );
  }

  private async logUsageSuccess(response: AIResponse) {
    try {
      const usageModule = await import('@/lib/services/usage.service');
      await usageModule.UsageService.logFromResponse(response);
    } catch {}
  }

  private async logUsageFailure(error: AIProviderError, task: AITask) {
    try {
      const usageModule = await import('@/lib/services/usage.service');
      await usageModule.UsageService.logFromError(error, task, 0);
    } catch {}
  }

  getHealthSnapshot() {
    return healthManager.getHealthSnapshot();
  }

  getModelSnapshot() {
    return healthManager.getModelSnapshot();
  }

  resetProvider(provider: AIProvider) {
    healthManager.resetProvider(provider);
  }

  getCacheStats() {
    return aiCache.getStats();
  }

  clearCache() {
    aiCache.clear();
  }
}

export const aiOrchestrator = new AIOrchestrator();
