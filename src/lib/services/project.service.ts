import { Prisma, Project } from '@prisma/client';
import { aiLogger } from '@/ai/logger';
import { isImageFile } from '@/builder/project-files';
import { GenerationResult } from '@/generator/types';
import prisma from '@/lib/prisma';
import { Blueprint as BlueprintType } from '@/validators/blueprint.validator';

export interface CreateProjectInput {
  userId: string;
  userPrompt: string;
  name: string;
  displayName: string;
  description: string;
}

export interface SaveGenerationInput {
  projectId: string;
  blueprint: BlueprintType;
  generationResult: GenerationResult;
  provider: string;
}

export interface ProjectWithDetails {
  project: Project;
  blueprint: BlueprintType | null;
  files: Array<{ path: string; content: string; source: string }> | null;
}

export class ProjectService {
  static async create(input: CreateProjectInput) {
    const project = await prisma.project.create({
      data: {
        userId: input.userId,
        userPrompt: input.userPrompt,
        name: input.name,
        displayName: input.displayName,
        description: input.description,
        status: 'GENERATING',
      },
    });

    aiLogger.info('Project created', undefined, undefined, { projectId: project.id });
    return project;
  }

  static async saveGeneration(input: SaveGenerationInput) {
    const { projectId, blueprint, generationResult } = input;

    await prisma.$transaction(async (transaction) => {
      await transaction.blueprint.upsert({
        where: { projectId },
        create: {
          projectId,
          data: blueprint as unknown as Prisma.JsonObject,
          featureCount: blueprint.features.length,
          modelCount: blueprint.dataModels.length,
          endpointCount: blueprint.apiEndpoints.length,
          pageCount: blueprint.pages.length,
          warnings: generationResult.warnings,
        },
        update: {
          data: blueprint as unknown as Prisma.JsonObject,
          featureCount: blueprint.features.length,
          modelCount: blueprint.dataModels.length,
          endpointCount: blueprint.apiEndpoints.length,
          pageCount: blueprint.pages.length,
          warnings: generationResult.warnings,
        },
      });

      await transaction.generation.create({
        data: {
          projectId,
          // A designed site is rendered from its blueprint, so only the client's images are stored.
          files: (blueprint.site ? generationResult.files.filter(isImageFile) : generationResult.files).map((file) => ({
            path: file.path,
            content: file.content,
            source: file.source,
          })) as unknown as Prisma.JsonArray,
          totalFiles: generationResult.stats.totalFiles,
          templateFiles: generationResult.stats.templateGenerated,
          aiFiles: generationResult.stats.aiGenerated,
          totalSizeBytes: generationResult.stats.totalSizeBytes,
          latencyMs: generationResult.stats.totalLatencyMs,
          providersUsed: [input.provider],
          validationErrors: generationResult.errors.length,
          validationWarnings: generationResult.warnings.length,
          warnings: generationResult.warnings,
        },
      });

      await transaction.project.update({
        where: { id: projectId },
        data: {
          name: blueprint.projectName,
          displayName: blueprint.site?.content.name ?? blueprint.projectName,
          description: blueprint.description,
          status: 'GENERATED',
          totalFiles: generationResult.stats.totalFiles,
          totalSizeBytes: generationResult.stats.totalSizeBytes,
          generationTimeMs: generationResult.stats.totalLatencyMs,
        },
      });
    });
  }

  static async markFailed(projectId: string, error: string) {
    await prisma.project.update({
      where: { id: projectId },
      data: { status: 'FAILED' },
    });

    aiLogger.warn('Project marked as failed', undefined, undefined, {
      projectId,
      error,
    });
  }

  /**
   * Loads a project with its blueprint. For a designed site the files are only the client's images,
   * because everything else is rendered from the blueprint.
   */
  static async loadWithDetails(projectId: string): Promise<ProjectWithDetails | null> {
    const [project, [latest]] = await Promise.all([
      prisma.project.findUnique({ where: { id: projectId }, include: { blueprint: { select: { data: true } } } }),
      prisma.$queryRaw<Array<{ files: ProjectWithDetails['files'] }>>`
        SELECT CASE
          WHEN jsonb_exists(blueprint.data, 'site')
            THEN jsonb_path_query_array(generation.files, '$[*] ? (@.path starts with "public/images/")')
          ELSE generation.files
        END AS files
        FROM "Generation" generation
        LEFT JOIN "Blueprint" blueprint ON blueprint."projectId" = generation."projectId"
        WHERE generation."projectId" = ${projectId}
        ORDER BY generation."createdAt" DESC
        LIMIT 1`,
    ]);
    if (!project) {
      return null;
    }

    const { blueprint, ...details } = project;
    return {
      project: details,
      blueprint: (blueprint?.data ?? null) as BlueprintType | null,
      files: latest?.files ?? null,
    };
  }

  static async isOwner(projectId: string, userId: string) {
    return (await prisma.project.count({ where: { id: projectId, userId } })) > 0;
  }

  /** Design directions of the user's latest projects, so the next one can look different. */
  static async listRecentDirections(userId: string) {
    const rows = await prisma.$queryRaw<Array<{ direction: string | null }>>`
      SELECT blueprint.data #>> '{site,theme,direction}' AS direction
      FROM "Blueprint" blueprint
      JOIN "Project" project ON project.id = blueprint."projectId"
      WHERE project."userId" = ${userId}
      ORDER BY blueprint."createdAt" DESC
      LIMIT 3`;
    return rows.flatMap(({ direction }) => (direction ? [direction] : []));
  }

  static async listForUser(
    userId: string,
    page = 1,
    pageSize = 10,
    options: { includeTotal?: boolean } = {}
  ) {
    const skip = (page - 1) * pageSize;
    const includeTotal = options.includeTotal ?? true;
    const projectsPromise = prisma.project.findMany({
      where: { userId },
      include: {
        blueprint: {
          select: {
            featureCount: true,
            modelCount: true,
            pageCount: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    });

    const totalPromise = includeTotal
      ? prisma.project.count({
          where: { userId },
        })
      : Promise.resolve<number | null>(null);

    const [projects, totalResult] = await Promise.all([projectsPromise, totalPromise]);
    const total = totalResult ?? projects.length;

    return {
      projects,
      total,
      totalPages: includeTotal ? Math.max(1, Math.ceil(total / pageSize)) : 1,
    };
  }

  static async delete(projectId: string) {
    await prisma.project.delete({
      where: { id: projectId },
    });
  }

  static async archive(projectId: string) {
    await prisma.project.update({
      where: { id: projectId },
      data: { status: 'ARCHIVED' },
    });
  }
}
