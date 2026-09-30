'use client';

import { useMemo, useState } from 'react';
import { buildSitePreview } from '@/generator/site/preview';
import type { Blueprint } from '@/validators/blueprint.validator';
import FileExplorer, { type FileItem } from './FileExplorer';
import PhonePreviewFrame from './PhonePreviewFrame';
import SitePreviewFrame from './SitePreviewFrame';

interface PreviewPanelProps {
  url: string | null;
  logs: string[];
  isReady: boolean;
  files?: FileItem[];
  /** A designed site is shown directly from its blueprint, without a sandbox. */
  blueprint?: Blueprint | null;
  projectId?: string | null;
  /** The text is still being written, so only the preview is useful. */
  isDraft?: boolean;
  onFix?: () => void | Promise<void>;
}

type Tab = 'preview' | 'code' | 'logs';
type ViewMode = 'desktop' | 'mobile';

export default function PreviewPanel({
  url,
  logs,
  isReady,
  files = [],
  blueprint,
  projectId,
  isDraft = false,
  onFix,
}: PreviewPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>('preview');
  const [viewMode, setViewMode] = useState<ViewMode>('desktop');
  const [iframeKey, setIframeKey] = useState(0);
  const [route, setRoute] = useState('/');
  const [siteError, setSiteError] = useState<string | null>(null);
  const preview = useMemo(
    () => (blueprint?.site ? buildSitePreview(blueprint, files.filter((file) => file.path.startsWith('public/images/'))) : null),
    [blueprint, files]
  );
  const openHref = preview
    ? projectId && !isDraft
      ? `/preview?project=${encodeURIComponent(projectId)}`
      : null
    : url && `/preview?src=${encodeURIComponent(url)}`;

  const status = useMemo(() => {
    if (isDraft) {
      return { label: 'First draft', tone: 'warning' as const };
    }

    if (url || preview) {
      return { label: 'Live preview', tone: 'success' as const };
    }

    if (isReady) {
      return { label: 'Preview unavailable', tone: 'warning' as const };
    }

    return { label: 'Preparing sandbox', tone: 'default' as const };
  }, [isDraft, isReady, preview, url]);

  const showFixButton = useMemo(
    () => !preview && Boolean(onFix) && files.length > 0 && hasRepairableIssue(logs, url, isReady),
    [files.length, isReady, logs, onFix, preview, url]
  );

  const siteFrame = preview ? (
    <SitePreviewFrame
      key={`${iframeKey}-${viewMode}`}
      preview={preview}
      title="Generated site preview"
      route={route}
      onRouteChange={setRoute}
      onError={setSiteError}
    />
  ) : null;

  return (
    <div className="glass-panel flex h-full flex-col overflow-hidden rounded-[30px] shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
      <div className="border-b border-slate-200 bg-[rgba(255,255,255,0.78)] px-4 py-3 dark:border-[rgba(148,163,184,0.1)] dark:bg-[rgba(10,14,26,0.6)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="sr-only">Project workspace</h3>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>

          <div className="flex flex-wrap items-center gap-2">
            <div className="theme-card inline-flex rounded-full p-1">
              <TabButton active={activeTab === 'preview'} onClick={() => setActiveTab('preview')}>
                Preview
              </TabButton>
              <TabButton active={activeTab === 'code'} onClick={() => setActiveTab('code')}>
                Code
              </TabButton>
              <TabButton active={activeTab === 'logs'} onClick={() => setActiveTab('logs')}>
                Logs
              </TabButton>
            </div>

            {activeTab === 'preview' && preview ? (
              <label>
                <span className="sr-only">Page</span>
                <select
                  value={route}
                  onChange={(event) => setRoute(event.target.value)}
                  className="theme-card h-10 max-w-[11rem] rounded-full px-4 text-xs font-semibold"
                >
                  {preview.content.pages.map((page) => (
                    <option key={page.route} value={page.route}>
                      {page.name}
                    </option>
                  ))}
                  {preview.navigation.map((link) => (
                    <option key={link.href} value={link.href}>
                      {link.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {activeTab === 'preview' ? (
              <div className="theme-card inline-flex rounded-full p-1">
                <DeviceButton
                  label="Desktop preview"
                  active={viewMode === 'desktop'}
                  onClick={() => setViewMode('desktop')}
                  icon={<DesktopIcon />}
                />
                <DeviceButton
                  label="Mobile preview"
                  active={viewMode === 'mobile'}
                  onClick={() => setViewMode('mobile')}
                  icon={<MobileIcon />}
                />
              </div>
            ) : null}

            {url || preview ? (
              <>
                {showFixButton ? (
                  <button
                    type="button"
                    onClick={() => {
                      void onFix?.();
                    }}
                    className="theme-button-primary inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold"
                  >
                    Fix website
                  </button>
                ) : null}
                <IconButton
                  label="Refresh preview"
                  onClick={() => setIframeKey((value) => value + 1)}
                  icon={<RefreshIcon />}
                />
                {openHref ? (
                  <a
                    href={openHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="theme-button-secondary inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium"
                  >
                    Open
                  </a>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {activeTab === 'preview' ? (
          url || preview ? (
            <div
              className={`flex h-full w-full overflow-auto bg-[radial-gradient(circle_at_top,_rgba(185,130,77,0.1),_transparent_34%),radial-gradient(circle_at_right,_rgba(83,119,153,0.1),_transparent_30%),linear-gradient(180deg,_rgba(255,255,255,0.92),_rgba(241,245,249,0.82))] p-4 dark:bg-[radial-gradient(circle_at_top,_rgba(251,146,60,0.08),_transparent_34%),radial-gradient(circle_at_right,_rgba(90,165,255,0.08),_transparent_30%),linear-gradient(180deg,_rgba(10,14,26,0.8),_rgba(9,13,23,0.9))] ${
                viewMode === 'mobile' ? 'items-center justify-center' : ''
              }`}
            >
              {viewMode === 'mobile' ? (
                <PhonePreviewFrame
                  iframeKey={`${iframeKey}-${viewMode}`}
                  src={url ?? undefined}
                  title="Generated app preview"
                >
                  {siteFrame}
                </PhonePreviewFrame>
              ) : (
                <div className="theme-card h-full w-full overflow-hidden rounded-[26px]">
                  {siteFrame ?? (
                    <iframe
                      key={`${iframeKey}-${viewMode}`}
                      src={url ?? undefined}
                      title="Generated app preview"
                      className="h-full w-full border-0"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                    />
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center bg-[rgba(244,247,250,0.92)] px-6 text-center dark:bg-[rgba(10,14,26,0.5)]">
              <div className="max-w-md">
                <div className="theme-icon-badge mx-auto inline-flex h-14 w-14 items-center justify-center rounded-[20px]">
                  <PreviewGlyph />
                </div>
                <p className="mt-5 text-lg font-semibold text-slate-800 dark:text-slate-50">
                  {isReady ? 'Preview unavailable' : 'Preparing live preview'}
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
                  {isReady
                    ? 'The preview sandbox could not start, but your generated files and download remain available.'
                    : 'The sandbox is booting, installing dependencies, and getting your generated app ready.'}
                </p>
                {showFixButton ? (
                  <div className="mt-6 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        void onFix?.();
                      }}
                      className="theme-button-primary inline-flex rounded-full px-5 py-3 text-sm font-semibold transition hover:-translate-y-0.5"
                    >
                      Fix website
                    </button>
                    <p className="text-xs leading-6 text-slate-400 dark:text-slate-500">
                      Reproduce the issue in preview first when possible, then use this button to run another repair pass against the generated app.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          )
        ) : activeTab === 'code' ? (
          files.length > 0 ? (
            <div className="h-full bg-[linear-gradient(180deg,_rgba(255,255,255,0.9),_rgba(248,250,252,0.96))] p-4 dark:bg-[rgba(10,14,26,0.5)]">
              <div className="theme-card h-full overflow-hidden rounded-[26px]">
                <FileExplorer
                  files={files}
                  embedded
                  title="Code Explorer"
                  description="Open files, inspect generated output, and stay in the same workspace."
                />
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center bg-[rgba(244,247,250,0.92)] px-6 text-center dark:bg-[rgba(10,14,26,0.5)]">
              <div className="max-w-md">
                <div className="theme-icon-badge mx-auto inline-flex h-14 w-14 items-center justify-center rounded-[20px]">
                  <CodeGlyph />
                </div>
                <p className="mt-5 text-lg font-semibold text-slate-800 dark:text-slate-50">No code available yet</p>
                <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
                  Generate or reopen a project first, then use this tab to browse the full file tree and source code.
                </p>
              </div>
            </div>
          )
        ) : (
          <div className="h-full overflow-y-auto bg-slate-950 p-4 font-mono text-xs text-slate-300">
            {siteError ? <p className="py-1 leading-6 text-rose-300">Preview: {siteError}</p> : null}
            {logs.length === 0 ? (
              <p>No logs yet.</p>
            ) : (
              logs.map((log, index) => (
                <p key={`${index}-${log.slice(0, 24)}`} className="py-1 leading-6">
                  {log}
                </p>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
        active ? 'bg-[color:var(--brand-ink)] text-white dark:text-slate-950' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
      }`}
    >
      {children}
    </button>
  );
}

function DeviceButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
        active ? 'bg-[color:var(--brand-ink)] text-white dark:text-slate-950 shadow-sm' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
      }`}
    >
      {icon}
    </button>
  );
}

function IconButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="theme-button-secondary inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600"
    >
      {icon}
    </button>
  );
}

function StatusBadge({
  tone,
  children,
}: {
  tone: 'default' | 'success' | 'warning';
  children: string;
}) {
  const toneClass =
    tone === 'success'
      ? 'theme-status-success'
      : tone === 'warning'
        ? 'theme-status-accent'
        : 'theme-status-default';

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${toneClass}`}>
      {children}
    </span>
  );
}

function DesktopIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
      <rect x="3.5" y="4.5" width="17" height="11" rx="2" />
      <path d="M9 19.5h6" />
      <path d="M12 15.5v4" />
    </svg>
  );
}

function MobileIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 5.5h2" />
      <circle cx="12" cy="18.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.977V4.37" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.49 9.51a9 9 0 1 0 2.13 5.32" />
    </svg>
  );
}

function PreviewGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current" strokeWidth="1.8">
      <rect x="3.5" y="5" width="17" height="12" rx="2.5" />
      <path d="M9.5 19.5h5" />
    </svg>
  );
}

function CodeGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="m8 9-4 3 4 3" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m16 9 4 3-4 3" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m14 5-4 14" />
    </svg>
  );
}

function hasRepairableIssue(logs: string[], url: string | null, isReady: boolean) {
  if (!url && isReady) {
    return true;
  }

  const recentText = logs.slice(-30).join('\n');
  return /failed to compile|build error|preview error|runtime error|module not found|cannot resolve|nonerroremittederror|expression expected|typeerror|referenceerror|hydration|cannot read|is not defined|is not a function/i.test(
    recentText
  );
}
