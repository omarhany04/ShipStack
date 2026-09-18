'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import DownloadButton from './DownloadButton';
import PreviewPanel from './PreviewPanel';
import ProjectDatabasePanel from './ProjectDatabasePanel';
import { prepareGeneratedFiles } from '@/builder/file-writer';
import { downloadProject } from '@/builder/project-files';
import type { GeneratedFile } from '@/generator/types';
import { renderSiteFiles } from '@/lib/site-files';
import type { Blueprint } from '@/validators/blueprint.validator';

export interface SavedProjectFile {
  path: string;
  content: string;
  source: string;
}

interface SavedProjectWorkspaceProps {
  projectId: string;
  projectName: string;
  displayName: string;
  description: string;
  files: SavedProjectFile[];
  blueprint: Blueprint | null;
  stats: {
    totalFiles: number;
    totalSizeBytes: number;
    generationTimeMs: number;
  };
  status: string;
  createdAt: string;
  updatedAt: string;
}

type PreviewStatus = 'idle' | 'booting' | 'installing' | 'starting' | 'ready' | 'unavailable';

export default function SavedProjectWorkspace({
  projectId,
  projectName,
  displayName,
  description,
  files,
  blueprint,
  stats,
  status,
  createdAt,
  updatedAt,
}: SavedProjectWorkspaceProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [previewStatus, setPreviewStatus] = useState<PreviewStatus>('idle');
  const teardownRef = useRef<(() => Promise<void>) | null>(null);
  const previewContext = useMemo(
    () => blueprint ?? { projectName, description },
    [blueprint, description, projectName]
  );
  const isSite = Boolean(blueprint?.site);
  const storedFiles = useMemo(
    () =>
      isSite || files.length === 0
        ? []
        : prepareGeneratedFiles(
            files.map((file) => ({ path: file.path, content: file.content, source: normalizeSource(file.source) })),
            previewContext
          ),
    [files, isSite, previewContext]
  );
  const [siteFiles, setSiteFiles] = useState<GeneratedFile[]>([]);
  const normalizedFiles = isSite ? siteFiles : storedFiles;

  useEffect(() => {
    let active = true;
    if (blueprint?.site) {
      void renderSiteFiles(blueprint, files).then((rendered) => active && setSiteFiles(rendered));
    }
    return () => {
      active = false;
    };
  }, [blueprint, files]);

  useEffect(() => {
    let active = true;

    if (isSite) {
      setPreviewStatus('ready');
      return;
    }

    async function bootPreview() {
      if (storedFiles.length === 0) {
        setPreviewStatus('unavailable');
        setLogs((current) => [...current, 'No files were stored for this project.']);
        return;
      }

      setPreviewStatus('booting');
      setLogs([
        'Loading saved project files...',
        'Booting WebContainer preview for this stored project...',
      ]);

      try {
        const { buildFileSystemTree } = await import('@/builder/file-writer');
        const { runInWebContainer } = await import('@/lib/webcontainer');

        const result = await runInWebContainer(
          buildFileSystemTree(storedFiles, previewContext),
          {
            onStatus(nextStatus) {
              if (!active) {
                return;
              }

              if (nextStatus === 'booting') setPreviewStatus('booting');
              if (nextStatus === 'installing') setPreviewStatus('installing');
              if (nextStatus === 'starting') setPreviewStatus('starting');
              if (nextStatus === 'ready') setPreviewStatus('ready');
            },
            onLog(message) {
              if (!active) {
                return;
              }

              setLogs((current) => [...current.slice(-199), message]);
            },
            onUrl(url) {
              if (!active) {
                return;
              }

              setPreviewUrl(url);
            },
            onError(message) {
              if (!active) {
                return;
              }

              setPreviewStatus('unavailable');
              setLogs((current) => [...current.slice(-199), `Preview error: ${message}`]);
            },
          }
        );

        if (!active) {
          await result.teardown();
          return;
        }

        teardownRef.current = result.teardown;
      } catch (error) {
        if (!active) {
          return;
        }

        setPreviewStatus('unavailable');
        setLogs((current) => [
          ...current.slice(-199),
          `Preview error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        ]);
      }
    }

    void bootPreview();

    return () => {
      active = false;
      if (teardownRef.current) {
        void teardownRef.current();
        teardownRef.current = null;
      }
    };
  }, [isSite, previewContext, storedFiles]);

  function handleDownload() {
    return downloadProject(normalizedFiles, projectName);
  }

  return (
    <div className="space-y-6">
      <section className="glass-panel-strong overflow-hidden rounded-[34px] p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <p className="theme-eyebrow text-xs font-semibold uppercase tracking-[0.24em]">
              Saved Project
            </p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
              {displayName}
            </h1>
            <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300">{description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {blueprint && (isSite || files.length > 0) ? (
              // A full page load, because the builder needs its own preview sandbox.
              // eslint-disable-next-line @next/next/no-html-link-for-pages
              <a
                href={`/?project=${encodeURIComponent(projectId)}`}
                className="theme-button-secondary inline-flex rounded-full px-5 py-3 text-sm font-semibold transition hover:-translate-y-0.5"
              >
                Continue editing
              </a>
            ) : null}
            <ProjectDatabasePanel
              projectName={projectName}
              blueprint={blueprint}
              files={normalizedFiles}
              editHref={`/?project=${encodeURIComponent(projectId)}`}
            />
            <DownloadButton
              onDownload={handleDownload}
              projectName={projectName}
              fileCount={normalizedFiles.length}
              disabled={normalizedFiles.length === 0}
            />
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <StatCard label="Files" value={String(stats.totalFiles)} helper="Stored in the latest generation row" />
        <StatCard label="Bundle Size" value={formatBytes(stats.totalSizeBytes)} helper="Approximate output size" />
        <StatCard label="Generation Time" value={formatDuration(stats.generationTimeMs)} helper="Latest generation duration" />
        <StatCard label="Preview" value={previewLabel(previewStatus)} helper={previewHelper(previewStatus)} />
      </section>

      <div className="h-[760px]">
        <PreviewPanel
          url={previewUrl}
          logs={logs}
          isReady={previewStatus === 'ready' || previewStatus === 'unavailable'}
          files={normalizedFiles}
          blueprint={blueprint}
          projectId={projectId}
        />
      </div>

      {blueprint ? (
        <section className="glass-panel-strong rounded-[34px] p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between dark:border-[rgba(148,163,184,0.1)]">
            <div>
              <p className="theme-eyebrow text-xs font-semibold uppercase tracking-[0.24em]">
                Blueprint Snapshot
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-950 dark:text-slate-50">{blueprint.projectName}</h2>
            </div>
            <p className="max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300">{blueprint.description}</p>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-4">
            <SummaryColumn
              title={`Features (${blueprint.features.length})`}
              items={blueprint.features.map((feature) => `${feature.name} • ${feature.priority}`)}
            />
            <SummaryColumn
              title={`Models (${blueprint.dataModels.length})`}
              items={blueprint.dataModels.map((model) => `${model.name} • ${model.fields.length} fields`)}
            />
            <SummaryColumn
              title={`Endpoints (${blueprint.apiEndpoints.length})`}
              items={blueprint.apiEndpoints.slice(0, 10).map((endpoint) => `${endpoint.method} ${endpoint.path}`)}
            />
            <SummaryColumn
              title={`Pages (${blueprint.pages.length})`}
              items={[
                ...blueprint.pages.map((page) => `${page.name} • ${page.route}`),
                `Tech: ${blueprint.techStack.frontend}`,
                `Auth: ${blueprint.techStack.auth}`,
              ]}
            />
          </div>
        </section>
      ) : (
        <section className="glass-panel rounded-[32px] border border-dashed border-slate-300 px-6 py-10 text-center dark:border-slate-700">
          <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">No blueprint stored for this project</p>
          <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
            The files are still available, but this project does not currently have a persisted blueprint snapshot.
          </p>
        </section>
      )}
    </div>
  );
}

function normalizeSource(source: string): 'template' | 'ai' | 'hybrid' {
  if (source === 'ai' || source === 'hybrid') {
    return source;
  }

  return 'template';
}

function previewLabel(status: PreviewStatus) {
  switch (status) {
    case 'booting':
      return 'Booting';
    case 'installing':
      return 'Installing';
    case 'starting':
      return 'Starting';
    case 'ready':
      return 'Live';
    case 'unavailable':
      return 'Unavailable';
    default:
      return 'Queued';
  }
}

function previewHelper(status: PreviewStatus) {
  switch (status) {
    case 'booting':
      return 'Preparing the sandbox';
    case 'installing':
      return 'Installing dependencies';
    case 'starting':
      return 'Launching the dev server';
    case 'ready':
      return 'Interactive preview is running';
    case 'unavailable':
      return 'Files remain available below';
    default:
      return 'Preview will start automatically';
  }
}

function StatCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="theme-card rounded-[26px] px-5 py-5">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-bold text-slate-950 dark:text-slate-50">{value}</p>
      <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{helper}</p>
    </div>
  );
}

function SummaryColumn({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="theme-card rounded-[24px] px-4 py-4">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
        {items.map((item) => (
          <p key={item}>{item}</p>
        ))}
      </div>
    </div>
  );
}

function formatBytes(value: number) {
  if (!value) {
    return '0 KB';
  }

  if (value < 1024) {
    return `${value} B`;
  }

  return `${(value / 1024).toFixed(1)} KB`;
}

function formatDuration(value: number) {
  if (!value) {
    return '0 s';
  }

  if (value < 1000) {
    return `${value} ms`;
  }

  return `${(value / 1000).toFixed(1)} s`;
}
