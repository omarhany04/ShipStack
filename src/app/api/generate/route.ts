import { NextRequest, NextResponse } from 'next/server';
import { aiLogger } from '@/ai/logger';
import { aiOrchestrator } from '@/ai/orchestrator';
import { isImageFile } from '@/builder/project-files';
import {
  createSiteBlueprint,
  editSiteBlueprint,
  patchSiteBlueprint,
  syncSiteBlueprint,
  type BlueprintResult,
  type DraftKind,
} from '@/generator/blueprint';
import { generateProject } from '@/generator/code-generator';
import type { UploadedImage } from '@/generator/site/types';
import type { GeneratedFile, GenerationResult } from '@/generator/types';
import { MAX_IMAGES, MAX_IMAGES_LENGTH } from '@/lib/image-limits';
import { ProjectService } from '@/lib/services/project.service';
import { getCurrentUser } from '@/lib/services/session.service';
import { validateBlueprint, type Blueprint } from '@/validators/blueprint.validator';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

interface GenerateRequest {
  idea?: unknown;
  blueprint?: unknown;
  modificationPrompt?: unknown;
  /** A change the builder describes itself, which needs no model. */
  patch?: unknown;
  projectId?: unknown;
  images?: unknown;
}

const HEARTBEAT_MS = 10_000;
const IMAGE_PATH = /^public\/images\/upload-[a-z0-9]{6,24}\.(jpg|png|webp)$/;
const IMAGE_DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export async function POST(request: NextRequest): Promise<Response> {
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

    const user = await getCurrentUser().catch((error) => {
      // Only a missing sign-in is one. A database problem must not tell a signed-in client to sign in.
      if (error instanceof Error && error.message === 'Unauthorized') {
        return null;
      }
      throw error;
    });
    if (!user) {
      return errorResponse('Authentication required.', 401, requestId);
    }

    const [existing, recentDirections] = await Promise.all([
      typeof body.projectId === 'string' ? ProjectService.loadWithDetails(body.projectId) : null,
      ProjectService.listRecentDirections(user.id),
    ]);
    if (typeof body.projectId === 'string' && existing?.project.userId !== user.id) {
      return errorResponse('Project not found.', 404, requestId);
    }

    let run: (onDraft: (draft: Blueprint, kind: DraftKind) => void) => Promise<BlueprintResult>;
    if (body.blueprint === undefined) {
      run = (onDraft) => createSiteBlueprint(body.idea, { uploads, recentDirections, onDraft });
    } else {
      const { blueprint, errors } = validateBlueprint(body.blueprint);
      if (!blueprint) {
        return errorResponse('Edited blueprint is invalid.', 400, requestId, errors);
      }
      const change = typeof body.modificationPrompt === 'string' ? body.modificationPrompt : '';
      const patch = body.patch && typeof body.patch === 'object' ? (body.patch as Record<string, unknown>) : null;
      run = () =>
        patch
          ? patchSiteBlueprint(blueprint, patch, uploads)
          : change.trim()
            ? editSiteBlueprint(blueprint, change, uploads)
            : syncSiteBlueprint(blueprint, recentDirections);
    }

    return streamEvents(async (send) => {
      const result = await run((draft, kind) => send({ type: kind, blueprint: draft }));
      if (!result.success) {
        send({ type: 'error', requestId, error: result.error, details: result.details });
        return;
      }

      const { blueprint, provider, summary } = result;
      const previousImages = ((existing?.files ?? []) as GeneratedFile[]).filter(isImageFile);
      const project = generateProject(blueprint, { uploads, previousImages, warnings: result.warnings, startedAt });
      const projectId = await saveProject({
        projectId: existing?.project.id ?? null,
        userId: user.id,
        userPrompt: typeof body.idea === 'string' ? body.idea : blueprint.description,
        blueprint,
        project,
        provider,
      });

      send({
        type: 'done',
        requestId,
        projectId,
        blueprint,
        summary: summary ?? null,
        // The browser renders the files from the blueprint and already holds the attached images.
        images: project.files.filter(isImageFile).map((file) => file.path),
        stats: project.stats,
        warnings: [...project.warnings, ...project.errors],
        provider,
      });
    }, requestId);
  } catch (error) {
    aiLogger.error('Unhandled error in generate endpoint', undefined, undefined, {
      requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return errorResponse('Internal server error. Please try again.', 500, requestId);
  }
}

/** Sends one JSON object per line, so the browser can show a first draft while the rest is written. */
function streamEvents(work: (send: (event: object) => void) => Promise<void>, requestId: string) {
  const encoder = new TextEncoder();
  let isOpen = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => {
        if (isOpen) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      };
      const heartbeat = setInterval(() => send({ type: 'wait' }), HEARTBEAT_MS);
      try {
        await work(send);
      } catch (error) {
        aiLogger.error('Generation stream failed', undefined, undefined, {
          requestId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        send({ type: 'error', requestId, error: 'Internal server error. Please try again.' });
      } finally {
        clearInterval(heartbeat);
        if (isOpen) {
          controller.close();
        }
      }
    },
    cancel() {
      isOpen = false;
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  });
}

/** A site that cannot be saved is still shown, with a warning. */
async function saveProject(input: {
  projectId: string | null;
  userId: string;
  userPrompt: string;
  blueprint: Blueprint;
  project: GenerationResult;
  provider: string;
}) {
  const { blueprint, project, provider } = input;
  let { projectId } = input;
  try {
    projectId ??= (
      await ProjectService.create({
        userId: input.userId,
        userPrompt: input.userPrompt,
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
  return projectId;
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
