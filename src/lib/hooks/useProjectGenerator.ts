'use client';

import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { buildDisplayTree, buildFileSystemTree, prepareGeneratedFiles, TreeNode } from '@/builder/file-writer';
import { downloadProject } from '@/builder/project-files';
import type { ImageAttachment } from '@/lib/image-upload';
import { renderSiteFiles } from '@/lib/site-files';
import { Blueprint } from '@/validators/blueprint.validator';

export type PipelineStage =
  | 'idle'
  | 'validating'
  | 'generating_blueprint'
  | 'generating_code'
  | 'building'
  | 'preview_booting'
  | 'preview_installing'
  | 'preview_starting'
  | 'ready'
  | 'error';

interface ProjectStats {
  totalFiles: number;
  totalSizeBytes: number;
  /** Unknown for a project opened from the library. */
  totalLatencyMs?: number;
}

interface ProjectFile {
  path: string;
  content: string;
  source: string;
}

interface GenerateDone {
  type: 'done';
  projectId: string | null;
  blueprint: Blueprint;
  summary: string | null;
  /** Paths of the attached images the site uses. The browser already has their contents. */
  images: string[];
  stats: ProjectStats;
  warnings: string[];
  provider: string;
}

type GenerateEvent =
  | GenerateDone
  | { type: 'sketch' | 'draft'; blueprint: Blueprint }
  | { type: 'wait' }
  | { type: 'error'; error: string; details?: string[] };

export interface GeneratedProject {
  projectId: string | null;
  blueprint: Blueprint;
  files: ProjectFile[];
  displayTree: TreeNode | null;
  stats: ProjectStats | null;
  warnings: string[];
  /** What the latest follow-up request changed. */
  summary: string | null;
  /** The site before the latest change. */
  previous: Blueprint | null;
}

export interface PipelineState {
  stage: PipelineStage;
  progress: number;
  message: string;
  error: string | null;
  project: GeneratedProject | null;
  /** A change to the current site is running. The site stays on screen and usable meanwhile. */
  isUpdating: boolean;
  /** First version of a new site, shown while its text is still being written. */
  draft: Blueprint | null;
  previewUrl: string | null;
  logs: string[];
}

const STAGE_PROGRESS: Record<PipelineStage, number> = {
  idle: 0,
  validating: 5,
  generating_blueprint: 15,
  generating_code: 50,
  building: 70,
  preview_booting: 78,
  preview_installing: 88,
  preview_starting: 95,
  ready: 100,
  error: 0,
};

const STAGE_MESSAGES: Record<PipelineStage | 'sketch', string> = {
  idle: 'Describe your website to begin',
  validating: 'Validating your input...',
  generating_blueprint: 'Planning your pages, colours, and content...',
  sketch: 'Here is a quick sketch. Your own design and text are on the way.',
  generating_code: 'Writing the final text for every page. This first draft is already yours to look at.',
  building: 'Assembling the project...',
  preview_booting: 'Booting the preview sandbox...',
  preview_installing: 'Installing dependencies...',
  preview_starting: 'Starting the preview server...',
  ready: 'Your site is ready',
  error: 'Something went wrong',
};

interface RunOptions {
  preserveExistingProject?: boolean;
  introLog: string;
}

interface RunPreviewOptions {
  maxRepairAttempts?: number;
}

export function useProjectGenerator() {
  const [state, setState] = useState<PipelineState>({
    stage: 'idle',
    progress: 0,
    message: STAGE_MESSAGES.idle,
    error: null,
    project: null,
    isUpdating: false,
    draft: null,
    previewUrl: null,
    logs: [],
  });

  const teardownRef = useRef<(() => Promise<void>) | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function setStage(stage: PipelineStage, message?: string) {
    setState((current) => ({
      ...current,
      stage,
      progress: STAGE_PROGRESS[stage],
      message: message ?? STAGE_MESSAGES[stage],
      error: stage === 'error' ? current.error : null,
    }));
  }

  function addLog(message: string) {
    setState((current) => ({
      ...current,
      logs: [...current.logs, message],
    }));
  }

  function setError(message: string) {
    setState((current) => ({
      ...current,
      stage: 'error',
      progress: 0,
      message: 'Generation failed',
      error: message,
    }));
  }

  async function prepareRun(preserveExistingProject = false) {
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    if (preserveExistingProject) {
      setState((current) => ({ ...current, isUpdating: true, error: null, logs: [] }));
      return;
    }

    if (teardownRef.current) {
      await teardownRef.current();
      teardownRef.current = null;
    }

    setState({
      stage: 'validating',
      progress: STAGE_PROGRESS.validating,
      message: STAGE_MESSAGES.validating,
      error: null,
      project: null,
      isUpdating: false,
      draft: null,
      previewUrl: null,
      logs: [],
    });
  }

  async function runGeneration(
    payload: Record<string, unknown>,
    options: RunOptions,
    images: ImageAttachment[] = []
  ) {
    const knownFiles = options.preserveExistingProject ? (state.project?.files ?? []) : [];
    const knownImages = [
      ...knownFiles,
      ...images.map((image): ProjectFile => ({ path: image.path, content: image.dataUrl, source: 'template' })),
    ];
    await prepareRun(options.preserveExistingProject);

    try {
      if (!options.preserveExistingProject) {
        setStage('generating_blueprint');
      }

      addLog(options.introLog);

      const controller = abortRef.current;
      if (!controller) {
        throw new Error('Generation request controller was not initialized.');
      }

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...payload,
          images: images.map(({ path, dataUrl }) => ({ path, dataUrl })),
        }),
        signal: controller.signal,
      });

      const data = await readGeneration(response, (draft, kind) => {
        if (kind === 'sketch') {
          setState((current) => ({ ...current, draft, message: STAGE_MESSAGES.sketch }));
          return;
        }
        addLog(`Design ready: ${draft.site?.content.name ?? draft.projectName}. Writing the pages...`);
        setState((current) => ({
          ...current,
          draft,
          stage: 'generating_code',
          progress: STAGE_PROGRESS.generating_code,
          message: STAGE_MESSAGES.generating_code,
        }));
      });

      addLog(data.summary ?? `Site ready: ${data.blueprint.site?.content.name ?? data.blueprint.projectName}`);
      addLog(`Model: ${data.provider}`);

      const files = await renderSiteFiles(
        data.blueprint,
        knownImages.filter((file) => data.images.includes(file.path))
      );
      if (controller.signal.aborted) {
        throw createAbortError();
      }
      addLog(`Generated ${files.length} files`);
      setState((current) => ({
        ...current,
        draft: null,
        project: {
          projectId: data.projectId ?? current.project?.projectId ?? null,
          blueprint: data.blueprint,
          files,
          displayTree: buildDisplayTree(files, data.blueprint),
          stats: data.stats,
          warnings: data.warnings,
          summary: data.summary,
          previous: options.preserveExistingProject ? (current.project?.blueprint ?? null) : null,
        },
        isUpdating: false,
        previewUrl: null,
        stage: 'ready',
        progress: 100,
        message: STAGE_MESSAGES.ready,
      }));
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      const message = error instanceof Error ? error.message : 'Unexpected error';
      addLog(`Error: ${message}`);
      if (options.preserveExistingProject) {
        // A failed edit must never take away the site the user already has.
        setState((current) => ({ ...current, isUpdating: false, error: message }));
        return;
      }
      setError(message);
    }
  }

  async function generate(idea: string, images: ImageAttachment[] = []) {
    return runGeneration({ idea }, { introLog: 'Planning the pages, content, and design...' }, images);
  }

  async function refineWithPrompt(prompt: string, images: ImageAttachment[] = []) {
    if (!state.project) {
      return;
    }

    return runGeneration(
      {
        blueprint: state.project.blueprint,
        modificationPrompt: prompt,
        projectId: state.project.projectId,
      },
      {
        introLog: 'Applying your change to the current site...',
        preserveExistingProject: true,
      },
      images
    );
  }

  /** Applies a change that needs no model, such as a colour or a phone number. */
  async function applyPatch(patch: Record<string, unknown>, images: ImageAttachment[] = []) {
    if (!state.project) {
      return;
    }

    return runGeneration(
      { blueprint: state.project.blueprint, patch, projectId: state.project.projectId },
      { introLog: 'Updating the site...', preserveExistingProject: true },
      images
    );
  }

  async function regenerateFromBlueprint(blueprint: Blueprint) {
    if (!state.project) {
      return;
    }

    return runGeneration(
      {
        blueprint,
        projectId: state.project.projectId,
      },
      {
        introLog: 'Rebuilding the site from its blueprint...',
        preserveExistingProject: true,
      }
    );
  }

  /** Brings back the site as it was before the latest change. */
  async function undo() {
    if (state.project?.previous) {
      await regenerateFromBlueprint(state.project.previous);
    }
  }

  async function download() {
    if (!state.project) {
      return;
    }

    addLog('Preparing zip download...');
    await downloadProject(
      prepareGeneratedFiles(
        state.project.files.map((file) => ({ ...file, source: file.source as 'template' | 'ai' | 'hybrid' })),
        state.project.blueprint
      ),
      state.project.blueprint.projectName
    );
    addLog('Download started.');
  }

  /** Loads a saved project back into the builder, so it can be edited further. */
  async function openProject(projectId: string) {
    await prepareRun();
    const controller = abortRef.current;
    if (!controller) {
      return;
    }

    try {
      setStage('building', 'Opening your saved project...');
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, { signal: controller.signal });
      const data = (await response.json().catch(() => null)) as {
        success: boolean;
        error?: string;
        blueprint?: Blueprint | null;
        files?: ProjectFile[] | null;
      } | null;
      if (!data?.success || !data.blueprint || (!data.blueprint.site && !data.files?.length)) {
        throw new Error(data?.error ?? 'This project has no saved design to continue from.');
      }

      const { blueprint } = data;
      const stored = data.files ?? [];
      const files = blueprint.site
        ? await renderSiteFiles(blueprint, stored)
        : prepareGeneratedFiles(
            stored.map((file) => ({ ...file, source: file.source as 'template' | 'ai' | 'hybrid' })),
            blueprint
          );
      setState((current) => ({
        ...current,
        project: {
          projectId,
          blueprint,
          files,
          displayTree: buildDisplayTree(files, blueprint),
          stats: {
            totalFiles: files.length,
            totalSizeBytes: files.reduce((total, file) => total + file.content.length, 0),
          },
          warnings: [],
          summary: null,
          previous: null,
        },
      }));
      if (blueprint.site) {
        setStage('ready');
        return;
      }
      const result = await runPreview(files, blueprint, setStage, addLog, setState, controller.signal);
      teardownRef.current = result.teardown;
    } catch (error) {
      if (!isAbortError(error)) {
        setError(error instanceof Error ? error.message : 'The project could not be opened.');
      }
    }
  }

  async function reset() {
    abortRef.current?.abort();
    if (teardownRef.current) {
      await teardownRef.current();
      teardownRef.current = null;
    }

    setState({
      stage: 'idle',
      progress: 0,
      message: STAGE_MESSAGES.idle,
      error: null,
      project: null,
      isUpdating: false,
      draft: null,
      previewUrl: null,
      logs: [],
    });
  }

  async function cancelGeneration() {
    abortRef.current?.abort();
    abortRef.current = null;

    if (teardownRef.current) {
      await teardownRef.current();
      teardownRef.current = null;
    }

    try {
      const { teardownWebContainer } = await import('@/lib/webcontainer');
      await teardownWebContainer();
    } catch {}

    setState((current) => {
      const hasProject = Boolean(current.project);
      return {
        ...current,
        stage: hasProject ? 'ready' : 'idle',
        progress: hasProject ? 100 : 0,
        message: hasProject
          ? 'Generation canceled. Latest output remains available.'
          : STAGE_MESSAGES.idle,
        error: null,
        isUpdating: false,
        draft: null,
        previewUrl: null,
        logs: hasProject
          ? [
              ...current.logs,
              'Generation canceled. The latest generated files remain available.',
            ]
          : [],
      };
    });
  }

  async function fixPreview() {
    if (!state.project) {
      return;
    }

    const currentProject = state.project;
    const currentLogs = state.logs;

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const controller = abortRef.current;

    if (!controller) {
      return;
    }

    if (teardownRef.current) {
      await teardownRef.current();
      teardownRef.current = null;
    }

    try {
      const { teardownWebContainer } = await import('@/lib/webcontainer');
      await teardownWebContainer();
    } catch {}

    setState((current) => ({
      ...current,
      stage: 'preview_booting',
      progress: STAGE_PROGRESS.preview_booting,
      message: 'Analyzing preview issues and repairing the generated app...',
      error: null,
      previewUrl: null,
    }));
    addLog('Manual repair requested. Inspecting the latest preview/build issues...');

    try {
      const { requestPreviewRepair } = await import('@/lib/preview-repair');
      const preparedFiles = prepareGeneratedFiles(
        currentProject.files.map((file) => ({
          path: file.path,
          content: file.content,
          source: file.source as 'template' | 'ai' | 'hybrid',
        })),
        currentProject.blueprint
      );

      const repairIntent = [
        'User manually requested preview repair after hitting errors while navigating or interacting with the generated app.',
        'Prioritize a fully functional site: stable routes, scrolling, client interactions, and build/runtime safety.',
      ].join('\n');

      const repairResult = await requestPreviewRepair(
        preparedFiles,
        currentProject.blueprint,
        currentLogs,
        repairIntent,
        { aggressive: true }
      );

      let filesForRetry = preparedFiles;

      if (repairResult) {
        filesForRetry = repairResult.files;
        addLog(
          `Manual repair updated ${repairResult.repairedPaths.length} file${
            repairResult.repairedPaths.length === 1 ? '' : 's'
          }. Retrying preview...`
        );
        repairResult.warnings.forEach((warning) => addLog(`Repair note: ${warning}`));

        setState((current) => ({
          ...current,
          project: current.project
            ? {
                ...current.project,
                files: filesForRetry,
                displayTree: buildDisplayTree(filesForRetry, currentProject.blueprint),
                warnings: mergeProjectWarnings(current.project.warnings, repairResult.warnings),
              }
            : current.project,
        }));
      } else {
        addLog('Manual repair did not change files. Retrying preview with the latest workspace...');
      }

      const result = await runPreview(
        filesForRetry,
        currentProject.blueprint,
        setStage,
        addLog,
        setState,
        controller.signal,
        { maxRepairAttempts: 4 }
      );
      teardownRef.current = result.teardown;

      setState((current) => ({
        ...current,
        stage: 'ready',
        progress: 100,
        message: STAGE_MESSAGES.ready,
      }));
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      const message = error instanceof Error ? error.message : 'Preview repair failed';
      addLog(`Manual repair failed: ${message}`);
      setState((current) => ({
        ...current,
        stage: 'ready',
        progress: 100,
        message: 'Project generated (preview unavailable)',
        error: message,
        previewUrl: null,
      }));
    }
  }

  return {
    state,
    generate,
    openProject,
    refineWithPrompt,
    applyPatch,
    undo,
    regenerateFromBlueprint,
    cancelGeneration,
    fixPreview,
    download,
    reset,
  };
}

/** Reads the answer line by line, so the first draft can be shown before the site is finished. */
async function readGeneration(
  response: Response,
  onDraft: (draft: Blueprint, kind: 'sketch' | 'draft') => void
): Promise<GenerateDone> {
  if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('ndjson')) {
    const data = (await response.json().catch(() => null)) as { error?: string; details?: string[] } | null;
    throw new Error(formatFailure(data?.error || `Request failed with status ${response.status}`, data?.details));
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value ?? '';
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line) as GenerateEvent;
      if (event.type === 'sketch' || event.type === 'draft') {
        onDraft(event.blueprint, event.type);
      } else if (event.type === 'error') {
        throw new Error(formatFailure(event.error, event.details));
      } else if (event.type === 'done') {
        return event;
      }
    }
    if (done) {
      throw new Error('The connection closed before the site was finished. Please try again.');
    }
  }
}

function formatFailure(error: string, details: string[] = []) {
  return [error, ...details.filter(Boolean).map((detail) => `- ${detail}`)].join('\n');
}

async function runPreview(
  files: Array<{ path: string; content: string; source: 'template' | 'ai' | 'hybrid' }>,
  blueprint: Blueprint,
  setStage: (stage: PipelineStage, message?: string) => void,
  addLog: (message: string) => void,
  setState: Dispatch<SetStateAction<PipelineState>>,
  signal: AbortSignal,
  options: RunPreviewOptions = {}
) {
  const { runInWebContainer } = await import('@/lib/webcontainer');
  const { requestPreviewRepair } = await import('@/lib/preview-repair');
  const maxRepairAttempts = Math.max(0, options.maxRepairAttempts ?? 1);
  let recentLogs: string[] = [];
  let currentFiles = files;
  let lastErrorMessage = '';

  const executePreview = async (
    previewFiles: Array<{ path: string; content: string; source: 'template' | 'ai' | 'hybrid' }>
  ) => {
    if (signal.aborted) {
      throw createAbortError();
    }

    return runInWebContainer(
      buildFileSystemTree(previewFiles, blueprint),
      {
        onStatus(status) {
          if (status === 'booting') setStage('preview_booting');
          if (status === 'installing') setStage('preview_installing');
          if (status === 'starting') setStage('preview_starting');
          if (status === 'ready') setStage('ready');
        },
        onLog(message) {
          recentLogs = [...recentLogs.slice(-199), message];
          addLog(message);
        },
        onUrl(url) {
          // The query makes the frame reload after an edit, as the address itself does not change.
          setState((current) => ({
            ...current,
            previewUrl: `${url.replace(/\/$/, '')}/?v=${Date.now().toString(36)}`,
          }));
        },
        onError(message) {
          lastErrorMessage = message;
          addLog(`Preview error: ${message}`);
        },
      },
      { signal }
    );
  };

  for (let repairAttempt = 0; repairAttempt <= maxRepairAttempts; repairAttempt += 1) {
    try {
      return await executePreview(currentFiles);
    } catch (error) {
      if (signal.aborted || isAbortError(error)) {
        throw createAbortError();
      }

      const failureMessage = error instanceof Error ? error.message : 'Preview failed';
      if (repairAttempt >= maxRepairAttempts) {
        setState((current) => ({
          ...current,
          stage: 'ready',
          progress: 100,
          message: 'Project generated (preview unavailable)',
        }));
        throw error;
      }

      const repairResult = await requestPreviewRepair(
        currentFiles,
        blueprint,
        recentLogs,
        lastErrorMessage || failureMessage,
        { aggressive: true }
      );

      if (signal.aborted) {
        throw createAbortError();
      }

      if (!repairResult) {
        // The files are fine, so the sandbox itself failed. Starting it again usually helps.
        addLog('Restarting the preview sandbox...');
        recentLogs = [];
        lastErrorMessage = '';
        continue;
      }

      currentFiles = repairResult.files;
      recentLogs = [];
      lastErrorMessage = '';
      addLog(
        `${repairAttempt === 0 ? 'Automatic repair' : `Automatic repair cycle ${repairAttempt + 1}`} updated ${
          repairResult.repairedPaths.length
        } file${repairResult.repairedPaths.length === 1 ? '' : 's'}. Retrying preview...`
      );
      repairResult.warnings.forEach((warning) => addLog(`Repair note: ${warning}`));
      setState((current) => ({
        ...current,
        project: current.project
          ? {
              ...current.project,
              files: currentFiles,
              displayTree: buildDisplayTree(currentFiles, blueprint),
              warnings: mergeProjectWarnings(current.project.warnings, repairResult.warnings),
            }
          : current.project,
        previewUrl: null,
      }));
    }
  }

  throw new Error('Preview failed');
}

function createAbortError() {
  return new DOMException('Generation canceled by the user.', 'AbortError');
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError';
}

const REPAIR_WARNING_PATTERNS = [
  /^Automatically repaired \d+ generated file/i,
  /^Some generated files still have syntax issues:/i,
  /^Some generated files still have validation issues:/i,
  /^Automatic repair produced remaining syntax issues in /i,
];

function mergeProjectWarnings(existing: string[], incoming: string[]) {
  const preservedWarnings = existing.filter((warning) => !REPAIR_WARNING_PATTERNS.some((pattern) => pattern.test(warning)));
  const merged = [...preservedWarnings, ...incoming];

  return merged.filter((warning, index) => merged.indexOf(warning) === index);
}
