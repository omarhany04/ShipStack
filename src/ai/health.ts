import { getEnvConfig } from '@/config/env';
import { aiLogger } from './logger';
import { isProviderConfigured } from './providers';
import {
  AIModelRef,
  AIProvider,
  AIProviderError,
  ModelHealthState,
  ProviderHealthState,
} from './types';

const RETIRED_MODEL_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const AUTH_COOLDOWN_MS = 10 * 60 * 1000;
const SLOW_MODEL_MS = 3 * 60 * 1000;
const SPREAD_OVER = 6;
/** The account has no payment method or paid plan, so none of the provider's models will answer. */
const NEEDS_CARD = /customer_verification_required|payment_method_required|no_api_budget|add a (?:credit )?card/i;
/** Only this model is outside the free plan. The provider's other models still work. */
const OUTSIDE_PLAN = /tier_not_allowed/i;

/** Tracks cooldowns per model, because free quotas are counted per model, not per provider. */
class ModelHealthManager {
  private states = new Map<string, ModelHealthState>();
  private slowUntil = new Map<string, number>();
  private providerDisabledUntil = new Map<AIProvider, number>();
  private sharedUntil = new Map<string, number>();
  private running = new Map<string, number>();

  isAvailable(ref: AIModelRef) {
    return this.getCooldownRemaining(ref) === 0;
  }

  getCooldownRemaining(ref: AIModelRef) {
    const until = Math.max(
      this.states.get(ref.key)?.disabledUntil ?? 0,
      this.sharedUntil.get(ref.key) ?? 0,
      this.providerDisabledUntil.get(ref.provider) ?? 0
    );

    return Math.max(0, until - Date.now());
  }

  /** Remembers a model that kept a request waiting, so the next ones ask it last. */
  recordSlow(ref: AIModelRef) {
    this.slowUntil.set(ref.key, Date.now() + SLOW_MODEL_MS);
  }

  isSlow(ref: AIModelRef) {
    return (this.slowUntil.get(ref.key) ?? 0) > Date.now();
  }

  /**
   * Picks the next model from a list ordered by quality. Requests that arrive together are spread over
   * the best few, so a burst does not spend one model's allowance while the others wait.
   */
  pickNext(candidates: AIModelRef[]): AIModelRef | undefined {
    const ready = candidates.filter((ref) => this.isAvailable(ref));
    const quick = ready.filter((ref) => !this.isSlow(ref));
    return (quick.length > 0 ? quick : ready)
      .slice(0, SPREAD_OVER)
      .reduce<AIModelRef | undefined>(
        (best, ref) => (!best || this.getRunning(ref) < this.getRunning(best) ? ref : best),
        undefined
      );
  }

  recordStart(ref: AIModelRef) {
    this.running.set(ref.key, this.getRunning(ref) + 1);
  }

  recordEnd(ref: AIModelRef) {
    this.running.set(ref.key, Math.max(0, this.getRunning(ref) - 1));
  }

  getTotalRunning() {
    return [...this.running.values()].reduce((total, count) => total + count, 0);
  }

  private getRunning(ref: AIModelRef) {
    return this.running.get(ref.key) ?? 0;
  }

  /** Applies a limit that another server ran into, so this one does not have to find out itself. */
  applyKnownLimit(key: string, until: number) {
    const known = this.sharedUntil.get(key) ?? 0;
    this.sharedUntil.set(key, Math.max(known, until));
  }

  recordSuccess(ref: AIModelRef) {
    const state = this.getState(ref);
    state.totalRequests += 1;
    state.consecutiveFailures = 0;
    state.disabledUntil = null;
  }

  recordFailure(ref: AIModelRef, error: unknown) {
    const { defaultCooldownMs, maxCooldownMs } = getEnvConfig().health;
    const state = this.getState(ref);
    const providerError = error instanceof AIProviderError ? error : null;

    state.totalRequests += 1;
    state.totalFailures += 1;
    state.consecutiveFailures += 1;
    state.lastError = error instanceof Error ? error.message : 'Unknown error';

    let cooldownMs = 0;
    const status = providerError?.statusCode;
    if (NEEDS_CARD.test(state.lastError)) {
      this.providerDisabledUntil.set(ref.provider, Date.now() + RETIRED_MODEL_COOLDOWN_MS);
      cooldownMs = RETIRED_MODEL_COOLDOWN_MS;
      // Any other 403 from AI Gateway is about one model outside the free tier, not a bad sign-in.
    } else if (status === 403 && (ref.provider === AIProvider.VERCEL || OUTSIDE_PLAN.test(state.lastError))) {
      cooldownMs = RETIRED_MODEL_COOLDOWN_MS;
    } else if (status === 401 || status === 403) {
      this.providerDisabledUntil.set(ref.provider, Date.now() + AUTH_COOLDOWN_MS);
      cooldownMs = AUTH_COOLDOWN_MS;
    } else if (providerError?.statusCode === 404) {
      cooldownMs = RETIRED_MODEL_COOLDOWN_MS;
    } else if (providerError?.isQuotaError || providerError?.isRateLimitError) {
      cooldownMs =
        providerError.retryAfterMs ??
        Math.min(defaultCooldownMs * 2 ** (state.consecutiveFailures - 1), maxCooldownMs);
    } else if (providerError?.statusCode && providerError.statusCode >= 500) {
      cooldownMs = Math.min(20_000 * state.consecutiveFailures, defaultCooldownMs);
    } else if (state.consecutiveFailures >= 2) {
      cooldownMs = defaultCooldownMs;
    }

    if (cooldownMs > 0) {
      state.disabledUntil = Date.now() + cooldownMs;
      aiLogger.warn(`Model cooling down: ${ref.model}`, ref.provider, undefined, {
        cooldownMs,
        statusCode: providerError?.statusCode ?? null,
      });
    }
  }

  resetProvider(provider: AIProvider) {
    this.providerDisabledUntil.delete(provider);
    for (const [key, state] of this.states) {
      if (state.provider === provider) {
        this.states.delete(key);
      }
    }
    aiLogger.info('Provider manually reset', provider);
  }

  getModelSnapshot() {
    return [...this.states.values()].map((state) => ({ ...state }));
  }

  /** A provider counts as available while at least one of its models can take requests. */
  getHealthSnapshot(): ProviderHealthState[] {
    const now = Date.now();

    return Object.values(AIProvider).map((provider) => {
      const states = [...this.states.values()].filter((state) => state.provider === provider);
      const providerUntil = this.providerDisabledUntil.get(provider) ?? 0;
      const cooling = states.filter((state) => (state.disabledUntil ?? 0) > now);
      const allCooling = states.length > 0 && cooling.length === states.length;
      const soonest = allCooling
        ? Math.min(...cooling.map((state) => state.disabledUntil ?? now))
        : 0;
      const disabledUntil = Math.max(providerUntil > now ? providerUntil : 0, soonest);
      const lastFailed = states.filter((state) => state.lastError).pop();

      return {
        provider,
        isAvailable: isProviderConfigured(provider) && disabledUntil === 0,
        disabledUntil: disabledUntil || null,
        consecutiveFailures: Math.max(0, ...states.map((state) => state.consecutiveFailures)),
        lastError: lastFailed?.lastError ?? null,
        lastErrorTimestamp: null,
        totalRequests: states.reduce((sum, state) => sum + state.totalRequests, 0),
        totalFailures: states.reduce((sum, state) => sum + state.totalFailures, 0),
      };
    });
  }

  private getState(ref: AIModelRef) {
    let state = this.states.get(ref.key);
    if (!state) {
      state = {
        key: ref.key,
        provider: ref.provider,
        model: ref.model,
        disabledUntil: null,
        consecutiveFailures: 0,
        lastError: null,
        totalRequests: 0,
        totalFailures: 0,
      };
      this.states.set(ref.key, state);
    }

    return state;
  }
}

export const healthManager = new ModelHealthManager();
