import { NextRequest, NextResponse } from 'next/server';
import { aiLogger } from '@/ai/logger';
import { aiOrchestrator } from '@/ai/orchestrator';
import { isImageFile } from '@/builder/project-files';
import {
  createSiteBlueprint,
  editSiteBlueprint,
  syncSiteBlueprint,
  type BlueprintResult,
} from '@/generator/blueprint';
import { generateProject } from '@/generator/code-generator';
import type { UploadedImage } from '@/generator/site/types';
import type { GeneratedFile } from '@/generator/types';
import { MAX_IMAGES, MAX_IMAGES_LENGTH } from '@/lib/image-limits';
import { ProjectService } from '@/lib/services/project.service';
import { getCurrentUser } from '@/lib/services/session.service';
import { validateBlueprint } from '@/validators/blueprint.validator';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

interface GenerateRequest {
  idea?: unknown;
  blueprint?: unknown;
  modificationPrompt?: unknown;
  projectId?: unknown;
  images?: unknown;
}

const IMAGE_PATH = /^public\/images\/upload-[a-z0-9]{6,24}\.(jpg|png|webp)$/;
const IMAGE_DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const requestId = `req_${crypto.randomUUID().slice(0, 12)}`;
  const startedAt = Date.now();

  try {
    const body = (await request.json().catch(() => null)) as GenerateRequest | null;
    if (!body || typeof body !== 'object') {
      return errorResponse('Invalid JSON in request body.', 400, requestId);
    }
    if (typeof body.idea !== 'string' && body.blueprint === undefined) {
      return errorResponse('Provide either an "idea" string or a valid "blueprint" object.', 400, requestId);
    }

    const uploads = parseUploads(body.images);
    if (!uploads) {
      return errorResponse('The attached images could not be read. Attach up to 6 JPG, PNG, or WebP images.', 400, requestId);
    }

    const user = await getCurrentUser().catch(() => null);
    if (!user) {
      return errorResponse('Authentication required.', 401, requestId);
    }

    const existing = typeof body.projectId === 'string' ? await ProjectService.loadWithDetails(body.projectId) : null;
    if (typeof body.projectId === 'string' && existing?.project.userId !== user.id) {
      return errorResponse('Project not found.', 404, requestId);
    }

    const recentDirections = await ProjectService.listRecentDirections(user.id);
    let result: BlueprintResult;
    if (body.blueprint === undefined) {
      result = await createSiteBlueprint(body.idea, { uploads, recentDirections });
    } else {
      const { blueprint, errors } = validateBlueprint(body.blueprint);
      if (!blueprint) {
        return errorResponse('Edited blueprint is invalid.', 400, requestId, errors);
      }
      const request = typeof body.modificationPrompt === 'string' ? body.modificationPrompt : '';
      result = request.trim()
        ? await editSiteBlueprint(blueprint, request, uploads)
        : await syncSiteBlueprint(blueprint, recentDirections);
    }

    if (!result.success) {
      return errorResponse(result.error, result.stage === 'input_validation' ? 400 : 502, requestId, result.details);
    }

    const { blueprint, provider, summary } = result;
    const previousImages = ((existing?.files ?? []) as GeneratedFile[]).filter(isImageFile);
    const project = generateProject(blueprint, { uploads, previousImages, warnings: result.warnings, startedAt });

    let projectId = existing?.project.id ?? null;
    try {
      projectId ??= (
        await ProjectService.create({
          userId: user.id,
          userPrompt: typeof body.idea === 'string' ? body.idea : blueprint.description,
          name: blueprint.projectName,
          displayName: blueprint.site?.content.name ?? blueprint.projectName,
          description: blueprint.description,
        })
      ).id;
      await ProjectService.saveGeneration({ projectId, blueprint, generationResult: project, provider });
    } catch (error) {
      aiLogger.error('Failed to save project generation', undefined, undefined, {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      project.warnings.push('The project could not be saved to your library. Download it to keep a copy.');
    }

    return NextResponse.json({
      success: true,
      requestId,
      projectId,
      blueprint,
      summary: summary ?? null,
      project: {
        // The browser already holds the attached images, so only their paths are sent back.
        files: project.files.filter((file) => !isImageFile(file)).map(({ path, content, source }) => ({ path, content, source })),
        images: project.files.filter(isImageFile).map((file) => file.path),
        stats: project.stats,
        warnings: [...project.warnings, ...project.errors],
      },
      metadata: { provider },
    });
  } catch (error) {
    aiLogger.error('Unhandled error in generate endpoint', undefined, undefined, {
      requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return errorResponse('Internal server error. Please try again.', 500, requestId);
  }
}

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: 'ok',
    providers: aiOrchestrator.getHealthSnapshot(),
    cache: aiOrchestrator.getCacheStats(),
  });
}

/** Returns null when anything other than a small set of images was sent. */
function parseUploads(value: unknown): UploadedImage[] | null {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.length > MAX_IMAGES) {
    return null;
  }

  const uploads: UploadedImage[] = [];
  let totalLength = 0;
  for (const entry of value as Array<Partial<UploadedImage> | null>) {
    const path = entry?.path;
    const dataUrl = entry?.dataUrl;
    if (typeof path !== 'string' || typeof dataUrl !== 'string') {
      return null;
    }
    totalLength += dataUrl.length;
    if (totalLength > MAX_IMAGES_LENGTH || !IMAGE_PATH.test(path) || !IMAGE_DATA.test(dataUrl)) {
      return null;
    }
    uploads.push({ path, dataUrl });
  }
  return uploads;
}

function errorResponse(error: string, status: number, requestId: string, details?: string[]) {
  return NextResponse.json({ success: false, requestId, error, details }, { status });
}
