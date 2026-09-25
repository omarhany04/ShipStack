'use client';

import { useState } from 'react';
import type { ImageAttachment } from '@/lib/image-upload';
import type { Blueprint } from '@/validators/blueprint.validator';
import AskTab from './AskTab';
import DetailsTab from './DetailsTab';
import LookTab from './LookTab';

interface SiteEditorProps {
  blueprint: Blueprint;
  isUpdating: boolean;
  /** Result of the latest change, shown above the controls. */
  summary?: string | null;
  error?: string | null;
  canUndo: boolean;
  onAsk: (prompt: string, images: ImageAttachment[]) => Promise<void>;
  /** Applies a change that needs no model, so it shows at once. */
  onPatch: (patch: Record<string, unknown>, images?: ImageAttachment[]) => Promise<void>;
  onUndo: () => void;
  onCancel: () => void;
}

const TABS = [
  { id: 'ask', label: 'Ask' },
  { id: 'look', label: 'Look' },
  { id: 'details', label: 'Your details' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function SiteEditor({
  blueprint,
  isUpdating,
  summary,
  error,
  canUndo,
  onAsk,
  onPatch,
  onUndo,
  onCancel,
}: SiteEditorProps) {
  const [tab, setTab] = useState<TabId>('ask');
  const tabs = blueprint.site ? TABS : TABS.slice(0, 1);

  return (
    <section
      aria-label="Edit your site"
      className="glass-panel flex h-full min-h-0 flex-col overflow-hidden rounded-[30px] shadow-[0_24px_80px_rgba(15,23,42,0.08)]"
    >
      <div role="tablist" aria-label="Ways to edit" className="flex gap-1 border-b border-slate-200/80 p-3 dark:border-[rgba(148,163,184,0.14)]">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`editor-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`editor-panel-${id}`}
            onClick={() => setTab(id)}
            className={`flex-1 rounded-full px-3 py-2.5 text-sm font-semibold transition ${
              tab === id
                ? 'bg-[color:var(--brand-ink)] text-white dark:text-slate-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="status" className="px-4 empty:hidden sm:px-5">
        {isUpdating ? (
          <div className="theme-status-accent mt-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm">
            <span className="flex items-center gap-3 font-medium">
              <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />
              Working on your change. The site stays usable.
            </span>
            <button type="button" onClick={onCancel} className="shrink-0 font-semibold underline underline-offset-4">
              Stop
            </button>
          </div>
        ) : error ? (
          <p className="theme-status-danger mt-4 whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-6">{error}</p>
        ) : summary ? (
          <div className="theme-status-success mt-4 flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm leading-6">
            <p dir="auto">{summary}</p>
            {canUndo ? (
              <button type="button" onClick={onUndo} className="shrink-0 font-semibold underline underline-offset-4">
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Every tab stays mounted, so half-typed text survives a look at another one. */}
      {tabs.map(({ id }) => (
        <div
          key={id}
          role="tabpanel"
          id={`editor-panel-${id}`}
          aria-labelledby={`editor-tab-${id}`}
          hidden={tab !== id}
          className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5"
        >
          {id === 'ask' ? <AskTab blueprint={blueprint} isUpdating={isUpdating} onAsk={onAsk} /> : null}
          {id === 'look' ? <LookTab blueprint={blueprint} isUpdating={isUpdating} onPatch={onPatch} /> : null}
          {id === 'details' ? <DetailsTab blueprint={blueprint} isUpdating={isUpdating} onPatch={onPatch} /> : null}
        </div>
      ))}
    </section>
  );
}
