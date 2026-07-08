import { aiLogger } from '@/ai/logger';
import { aiOrchestrator } from '@/ai/orchestrator';
import { buildBlueprintPrompt } from '@/ai/prompts';
import { AIOrchestrationError, AITask } from '@/ai/types';
import { validateBlueprint, type Blueprint } from '@/validators/blueprint.validator';
import { validateUserInput } from '@/validators/input.validator';
import { describeUploads, designSite, editSite, syncSite } from './site/designer';
import { buildDirectionGuide } from './site/prompts';
import type { UploadedImage } from './site/types';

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

interface CreateOptions {
  uploads: UploadedImage[];
  recentDirections: string[];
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
    const uploads = await describeUploads(options.uploads);
    const { prompt, systemPrompt } = buildBlueprintPrompt(brief, buildDirectionGuide(uploads, options.recentDirections));
    const response = await aiOrchestrator.execute({
      task: AITask.BLUEPRINT_GENERATION,
      prompt,
      systemPrompt,
      temperature: 0.9,
      maxTokens: 8192,
      expectJson: true,
      useCache: false,
      validate: (parsed) => {
        const { isValid, errors, blueprint } = validateBlueprint(parsed);
        return !isValid ? errors.join(' ') : blueprint?.brand ? null : 'The brand is missing.';
      },
    });
    const plan = validateBlueprint(response.parsed).blueprint;
    if (!plan) {
      throw new Error('The plan did not pass validation.');
    }

    const designNotes = (response.parsed as { designNotes?: unknown }).designNotes;
    const design = await designSite(plan, {
      brief: typeof designNotes === 'string' && designNotes ? `${brief}\nVisual wishes: ${designNotes}` : brief,
      uploads,
      recentDirections: options.recentDirections,
    });
    return { success: true, ...design, provider: `${response.provider}/${response.model}` };
  } catch (error) {
    return failFromError(error, 'The website could not be generated.');
  }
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
