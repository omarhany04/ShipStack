import { aiLogger } from '@/ai/logger';
import { aiOrchestrator } from '@/ai/orchestrator';
import { buildBlueprintPrompt } from '@/ai/prompts';
import { AIOrchestrationError, AITask } from '@/ai/types';
import { validateBlueprint, type Blueprint } from '@/validators/blueprint.validator';
import { validateUserInput } from '@/validators/input.validator';
import { applyBriefFacts, getBriefLanguage } from './site/brief';
import { composePlan } from './site/composer';
import { applySitePatch, describeUploads, designSite, editSite, getPublicImageUrl, syncSite } from './site/designer';
import { buildDirectionGuide } from './site/prompts';
import { createSeed } from './site/random';
import type { DescribedImage, UploadedImage } from './site/types';

export interface BlueprintSuccess {
  success: true;
  blueprint: Blueprint;
  warnings: string[];
  provider: string;
  /** What a follow-up request changed, in the language of the request. */
  summary?: string;
}

export interface BlueprintFailure {
  success: false;
  error: string;
  details?: string[];
  stage: 'input_validation' | 'ai_generation';
}

export type BlueprintResult = BlueprintSuccess | BlueprintFailure;

/** How long a client waits for a plan before the ready-made one takes over. */
const PLAN_DEADLINE_MS = 60_000;

/** A draft already has the final name, colours, and pages. A sketch only shows where the site is heading. */
export type DraftKind = 'sketch' | 'draft';

interface CreateOptions {
  uploads: UploadedImage[];
  recentDirections: string[];
  /** Called right away with a sketch from ready-made copy, then with a draft of the planned site. */
  onDraft?: (draft: Blueprint, kind: DraftKind) => void;
}

function failFromError(error: unknown, message: string): BlueprintFailure {
  aiLogger.error(message, undefined, undefined, { error: error instanceof Error ? error.message : 'Unknown error' });
  return {
    success: false,
    error: message,
    details: [
      error instanceof AIOrchestrationError
        ? 'All AI models are busy or over their free limit right now. Please try again in a minute.'
        : 'An unexpected error occurred. Please try again.',
    ],
    stage: 'ai_generation',
  };
}

/** Plans and designs a new website from the user's own words and images. */
export async function createSiteBlueprint(rawBrief: unknown, options: CreateOptions): Promise<BlueprintResult> {
  const input = validateUserInput(rawBrief);
  if (!input.isValid) {
    return { success: false, error: 'Invalid input.', details: input.errors, stage: 'input_validation' };
  }

  try {
    const brief = input.sanitized;
    const seed = createSeed();
    if (options.onDraft) {
      const sketch = await designSite(composePlan(brief), { brief, recentDirections: options.recentDirections, seed, isOffline: true });
      options.onDraft(sketch.blueprint, 'sketch');
    }
    const uploads = await describeUploads(options.uploads);
    const language = getBriefLanguage(brief);
    const languageRule = language ? `SITE LANGUAGE: ${language}\n\n` : '';
    const { prompt, systemPrompt } = buildBlueprintPrompt(
      brief,
      languageRule + buildDirectionGuide(uploads, options.recentDirections)
    );
    const response = await aiOrchestrator.execute({
      task: AITask.BLUEPRINT_GENERATION,
      deadlineMs: PLAN_DEADLINE_MS,
      prompt,
      systemPrompt,
      temperature: 0.9,
      maxTokens: 8192,
      expectJson: true,
      useCache: false,
      validate: (parsed) => {
        const { isValid, errors, blueprint } = validateBlueprint(parsed);
        if (!isValid) {
          return errors.join(' ');
        }
        if (!blueprint?.brand) {
          return 'The brand is missing.';
        }
        return language && !blueprint.brand.language.startsWith(language) ? `The site language must be "${language}".` : null;
      },
    }).catch((error: unknown) => {
      if (error instanceof AIOrchestrationError) {
        return null;
      }
      throw error;
    });
    if (!response) {
      return await createFromReadyMadeCopy(brief, uploads, options.recentDirections, seed);
    }
    const plan = validateBlueprint(response.parsed).blueprint;
    if (!plan) {
      throw new Error('The plan did not pass validation.');
    }

    const designNotes = (response.parsed as { designNotes?: unknown }).designNotes;
    const planned = plan.brand ? { ...plan, brand: applyBriefFacts(plan.brand, brief) } : plan;
    const designOptions = { brief, uploads, recentDirections: options.recentDirections, seed };
    if (options.onDraft) {
      options.onDraft((await designSite(planned, { ...designOptions, isOffline: true })).blueprint, 'draft');
    }
    const design = await designSite(planned, {
      ...designOptions,
      brief: typeof designNotes === 'string' && designNotes ? `${brief}\nVisual wishes: ${designNotes}` : brief,
    });
    return { success: true, ...design, provider: `${response.provider}/${response.model}` };
  } catch (error) {
    return failFromError(error, 'The website could not be generated.');
  }
}

/** With every model busy, the client still gets a complete site to look at and continue from. */
async function createFromReadyMadeCopy(
  brief: string,
  uploads: DescribedImage[],
  recentDirections: string[],
  seed: number
): Promise<BlueprintSuccess> {
  aiLogger.warn('No model could plan the site, so it is built from ready-made copy', undefined, AITask.BLUEPRINT_GENERATION);
  const design = await designSite(composePlan(brief), { brief, uploads, recentDirections, seed, isOffline: true });
  return {
    success: true,
    ...design,
    warnings: [
      'The AI models are very busy right now, so this site starts from ready-made copy for your kind of business. Ask for any change below to make it yours.',
    ],
    provider: 'ready-made',
  };
}

/** Applies a follow-up request. The current site stays as it is when no model can answer. */
export async function editSiteBlueprint(
  blueprint: Blueprint,
  rawRequest: string,
  uploads: UploadedImage[]
): Promise<BlueprintResult> {
  const request = rawRequest.trim().slice(0, 4000);
  if (request.length < 4) {
    return {
      success: false,
      error: 'Please describe the change in a few words.',
      stage: 'input_validation',
    };
  }

  try {
    return { success: true, ...(await editSite(blueprint, request, await describeUploads(uploads))) };
  } catch (error) {
    return failFromError(error, 'The change could not be applied. Your site is unchanged.');
  }
}

/** Rebuilds a site after its blueprint was edited by hand. */
export async function syncSiteBlueprint(blueprint: Blueprint, recentDirections: string[]): Promise<BlueprintResult> {
  try {
    const design = await syncSite(blueprint, { brief: blueprint.description, recentDirections });
    return { success: true, ...design, provider: 'blueprint-editor' };
  } catch (error) {
    return failFromError(error, 'The edited blueprint could not be applied.');
  }
}

/** Applies a change that needs no model, such as a colour or a phone number. */
export async function patchSiteBlueprint(
  blueprint: Blueprint,
  patch: Record<string, unknown>,
  /** The only picture the builder sends along with a patch is a new logo. */
  uploads: UploadedImage[] = []
): Promise<BlueprintResult> {
  if (!blueprint.site) {
    return { success: false, error: 'This project has no designed site to change.', stage: 'input_validation' };
  }
  try {
    return {
      success: true,
      blueprint: await applySitePatch(
        blueprint,
        patch,
        JSON.stringify(patch),
        uploads.map((upload) => ({ src: getPublicImageUrl(upload.path), description: 'Logo', role: 'logo', colors: [] }))
      ),
      warnings: [],
      summary: 'Your change is on the site.',
      provider: 'direct',
    };
  } catch (error) {
    return failFromError(error, 'The change could not be applied. Your site is unchanged.');
  }
}
