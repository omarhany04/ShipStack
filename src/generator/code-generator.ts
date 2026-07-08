import { aiLogger } from '@/ai/logger';
import { validateGeneratedFiles } from '@/builder/file-writer';
import { Blueprint } from '@/validators/blueprint.validator';
import { renderSiteProject } from './site/render';
import type { UploadedImage } from './site/types';
import { GeneratedFile, GenerationResult, GenerationStats } from './types';

interface GenerateProjectOptions {
  uploads?: UploadedImage[];
  /** Images attached in earlier requests, which the site may still use. */
  previousImages?: GeneratedFile[];
  warnings?: string[];
  startedAt?: number;
}

/** Renders a designed blueprint and adds the images it uses. */
export function generateProject(blueprint: Blueprint, options: GenerateProjectOptions = {}): GenerationResult {
  const { uploads = [], previousImages = [], warnings = [], startedAt = Date.now() } = options;
  const uploadedImages = uploads.map(
    (upload): GeneratedFile => ({ path: upload.path, content: upload.dataUrl, source: 'template', description: 'Client image' })
  );
  const files = [...renderSiteProject(blueprint), ...collectUsedImages(blueprint, [...previousImages, ...uploadedImages])];
  const errors = validateGeneratedFiles(files)
    .filter((issue) => issue.severity === 'error')
    .map((issue) => `${issue.file}: ${issue.message}`);
  const stats = computeStats(files, startedAt);

  aiLogger.info('Project generation complete', undefined, undefined, {
    direction: blueprint.site?.theme.direction,
    totalFiles: stats.totalFiles,
    totalSizeBytes: stats.totalSizeBytes,
    totalLatencyMs: stats.totalLatencyMs,
    errors,
  });

  return { success: errors.length === 0, files, stats, warnings, errors };
}

/** Client images that no page shows any more are left out of the project. */
function collectUsedImages(blueprint: Blueprint, images: GeneratedFile[]) {
  const content = JSON.stringify(blueprint.site?.content);
  const used = images.filter((image) => content.includes(`"/${image.path.replace(/^public\//, '')}"`));
  return [...new Map(used.map((image) => [image.path, image])).values()];
}

function computeStats(files: GeneratedFile[], startedAt: number): GenerationStats {
  const countBySource = (source: GeneratedFile['source']) => files.filter((file) => file.source === source).length;
  return {
    totalFiles: files.length,
    templateGenerated: countBySource('template'),
    aiGenerated: countBySource('ai'),
    hybridGenerated: countBySource('hybrid'),
    totalSizeBytes: files.reduce((total, file) => total + Buffer.byteLength(file.content), 0),
    totalLatencyMs: Date.now() - startedAt,
  };
}
