'use client';

import { useEffect, useMemo, useState } from 'react';
import { isDarkTheme } from '@/generator/site/theme';
import type { ImageAttachment } from '@/lib/image-upload';
import type { Blueprint } from '@/validators/blueprint.validator';
import ImageAttachments from './ImageAttachments';

interface FollowUpPromptProps {
  blueprint: Blueprint;
  onSubmit: (prompt: string, images: ImageAttachment[]) => void | Promise<void>;
  isLoading: boolean;
  /** Result of the latest request, shown above the form. */
  summary?: string | null;
  error?: string | null;
}

interface SuggestedRefinement {
  title: string;
  prompt: string;
}

export default function FollowUpPrompt({
  blueprint,
  onSubmit,
  isLoading,
  summary,
  error,
}: FollowUpPromptProps) {
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [prompt, setPrompt] = useState('');
  const candidates = useMemo(() => buildProjectSpecificSuggestions(blueprint), [blueprint]);
  const blueprintSignature = useMemo(() => {
    return JSON.stringify({
      projectName: blueprint.projectName,
      features: blueprint.features.map((feature) => feature.name),
      models: blueprint.dataModels.map((model) => model.name),
      pages: blueprint.pages.map((page) => page.route),
      auth: blueprint.techStack.auth,
    });
  }, [blueprint]);
  const [suggestion, setSuggestion] = useState<SuggestedRefinement>(() => candidates[0]);

  useEffect(() => {
    setSuggestion(candidates[Math.floor(Math.random() * candidates.length)] ?? candidates[0]);
  }, [blueprintSignature, candidates]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || isLoading) {
      return;
    }

    void onSubmit(prompt.trim(), images);
  }

  return (
    <section className="glass-panel rounded-[30px] p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-[rgba(148,163,184,0.1)]">
        <div className="theme-chip inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em]">
          Continue prompting
        </div>
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
            Ask for the next change
          </h3>
          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
            Describe it in your own words and in any language. Everything you do not mention stays
            exactly as it is.
          </p>
          {error ? (
            <p role="alert" className="theme-status-danger mt-4 whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-6">
              {error}
            </p>
          ) : summary ? (
            <p dir="auto" className="theme-status-success mt-4 rounded-2xl px-4 py-3 text-sm leading-6">
              {summary}
            </p>
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={`Example: ${suggestion.prompt}`}
          rows={6}
          disabled={isLoading}
          dir="auto"
          className="theme-input w-full rounded-[26px] px-4 py-4 text-sm leading-7 disabled:cursor-not-allowed disabled:opacity-60"
        />

        <ImageAttachments
          images={images}
          onChange={setImages}
          disabled={isLoading}
          hint="Attach new pictures and say where they belong."
        />

        <div className="theme-dark-panel rounded-[24px] px-4 py-4 text-sm text-slate-200">
          <p className="font-semibold text-white">Works best when you mention:</p>
          <div className="mt-3 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
            <p>The page and section to change</p>
            <p>New pages, products, or records</p>
            <p>Colours, fonts, and overall look</p>
            <p>Exact wording you want to see</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            If a change fails, your current site stays as it is.
          </p>
          <button
            type="submit"
            disabled={!prompt.trim() || isLoading}
            className="theme-button-primary inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Applying changes...' : 'Apply change'}
            <ArrowGlyph />
          </button>
        </div>
      </form>

      <div className="mt-5">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => setPrompt(suggestion.prompt)}
          className="theme-card group flex w-full items-start justify-between gap-4 rounded-[24px] px-4 py-4 text-left transition hover:border-[rgba(83,119,153,0.34)] hover:bg-[rgba(241,246,250,0.94)] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:border-[rgba(90,165,255,0.3)] dark:hover:bg-[rgba(15,23,42,0.6)]"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--brand-accent-strong)]">
              Suggested next move
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">{suggestion.title}</p>
            <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">{suggestion.prompt}</p>
          </div>
          <ArrowGlyph className="mt-1 h-4 w-4 flex-shrink-0 text-slate-300 transition group-hover:text-[color:var(--brand-accent)]" />
        </button>
      </div>
    </section>
  );
}

function buildProjectSpecificSuggestions(blueprint: Blueprint): SuggestedRefinement[] {
  const pages = blueprint.pages.filter((page) => page.kind !== 'app');
  const page = pages.find((entry) => entry.route !== '/') ?? pages[0];
  const pageName = page?.name ?? 'home';
  const model = blueprint.dataModels[0];
  const isDark = blueprint.site ? isDarkTheme(blueprint.site.theme) : false;
  const modelName = (model?.label ?? model?.name ?? 'records').toLowerCase();

  return [
    {
      title: 'Try a completely new look',
      prompt: 'Redesign the site with a completely different style, but keep all the text and photos.',
    },
    isDark
      ? {
          title: 'Switch to a light theme',
          prompt: 'Make the whole site light and airy, with a softer accent colour.',
        }
      : {
          title: 'Switch to a dark theme',
          prompt: 'Make the whole site dark, with a warmer accent colour and sharper corners.',
        },
    {
      title: `Expand the ${pageName} page`,
      prompt: `Add a photo gallery and a section with common questions to the ${pageName} page.`,
    },
    {
      title: 'Add another page',
      prompt: 'Add a page about our story, with how we started, how we work, and what we care about.',
    },
    {
      title: `Keep more details in ${modelName}`,
      prompt: `Add a status and an internal notes field to ${modelName} in the dashboard.`,
    },
    {
      title: 'Sharpen the home page',
      prompt: 'Rewrite the home page headline to be shorter and bolder, and move the strongest section up.',
    },
  ];
}

function ArrowGlyph({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.75 12H19.25" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m13.75 6.75 5.5 5.25-5.5 5.25" />
    </svg>
  );
}
