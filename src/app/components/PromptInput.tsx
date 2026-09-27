'use client';

import { useEffect, useRef, useState } from 'react';
import { BUILDER_SCROLL_TARGET, consumeBuilderScrollTarget } from '@/lib/builder-scroll';
import type { ImageAttachment } from '@/lib/image-upload';
import BriefDetails, { describeAnswers, EMPTY_ANSWERS } from './BriefDetails';
import ImageAttachments from './ImageAttachments';

interface PromptInputProps {
  onSubmit: (idea: string, images: ImageAttachment[]) => void | Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
}

const EXAMPLE_IDEAS = [
  {
    title: 'Independent hotel',
    prompt:
      'A website for a 12-room hotel in a restored townhouse in Lisbon, with rooms and rates, the rooftop breakfast, a neighbourhood guide, and booking requests. Calm, elegant, dark green.',
  },
  {
    title: 'Online store',
    prompt:
      'An online store for a small ceramics studio selling tableware and vases. Show the collections with prices, how each piece is made, care instructions, and a cart. Warm and handmade, but modern.',
  },
  {
    title: 'Clinic',
    prompt:
      'A website for a family dental clinic with treatments and price ranges, what happens on a first visit, answers for anxious patients, and appointment requests. Clean, bright, and reassuring.',
  },
  {
    title: 'Software product',
    prompt:
      'A website for a scheduling app for cleaning companies, with features, pricing plans, how it works, and a demo request form. The dashboard should manage clients, jobs, and staff.',
  },
] as const;

const OUTPUT_PREVIEWS = [
  'A complete multi-page site with its own design, copy, and photos',
  'A dashboard, database, and API to manage orders, messages, and content',
  'Live preview, follow-up changes, and the full source code to download',
] as const;

/** Leaves room for the optional details below the server's limit. */
const IDEA_CHARACTER_LIMIT = 3600;

export default function PromptInput({ onSubmit, isLoading, disabled }: PromptInputProps) {
  const [idea, setIdea] = useState('');
  const [answers, setAnswers] = useState(EMPTY_ANSWERS);
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!textareaRef.current) {
      return;
    }

    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 260)}px`;
  }, [idea]);

  useEffect(() => {
    const pendingTarget = consumeBuilderScrollTarget();
    const shouldScroll =
      pendingTarget === BUILDER_SCROLL_TARGET ||
      window.location.hash === `#${BUILDER_SCROLL_TARGET}`;

    if (!shouldScroll) {
      return;
    }

    const timeoutIds: number[] = [];

    const smoothScrollToBuilder = () => {
      const builder = document.getElementById(BUILDER_SCROLL_TARGET);

      if (!builder) {
        return;
      }

      const offsetTop = window.scrollY + builder.getBoundingClientRect().top - 112;

      window.scrollTo({
        top: Math.max(offsetTop, 0),
        left: 0,
        behavior: 'smooth',
      });
    };

    const frameId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

      [60, 180, 340].forEach((delay) => {
        timeoutIds.push(window.setTimeout(smoothScrollToBuilder, delay));
      });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      timeoutIds.forEach((timeoutId) => window.clearTimeout(timeoutId));
    };
  }, []);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!idea.trim() || isLoading || disabled) {
      return;
    }

    void onSubmit([idea.trim(), describeAnswers(answers)].filter(Boolean).join('\n\n'), images);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      handleSubmit(event);
    }
  }

  return (
    <div
      id={BUILDER_SCROLL_TARGET}
      className="mx-auto w-full max-w-[1200px] scroll-mt-28 animate-fade-up"
    >
      <div className="space-y-5">
        <form
          onSubmit={handleSubmit}
          className="glass-panel-strong soft-ring animate-shimmer overflow-hidden rounded-[34px] p-6 sm:p-7"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-[rgba(148,163,184,0.1)]">
            <div>
              <p className="theme-eyebrow text-xs font-semibold uppercase tracking-[0.26em]">
                Describe your website
              </p>
              <h3 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl dark:text-slate-50">
                Turn an idea into a finished website
              </h3>
              <p className="mt-3 max-w-3xl text-[15px] leading-8 text-slate-600 dark:text-slate-300">
                Say what the business does, who it is for, which pages you need, and the look you
                like. Write in any language. Real details such as prices and contact info are used as given.
              </p>
            </div>

            <div className="theme-chip-muted flex items-center gap-2 rounded-full px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
              <SparkGlyph />
              Guided input
            </div>
          </div>

          <div className="theme-card-muted mt-6 rounded-[30px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100">Your idea</p>
                <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                  Use <span className="font-semibold text-slate-600 dark:text-slate-400">Ctrl</span> +{' '}
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Enter</span> to generate quickly
                </p>
              </div>
              <span className="theme-chip-muted rounded-full px-3 py-1 text-[11px] font-semibold">
                {idea.length}/{IDEA_CHARACTER_LIMIT}
              </span>
            </div>

            <textarea
              ref={textareaRef}
              value={idea}
              onChange={(event) => setIdea(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={7}
              maxLength={IDEA_CHARACTER_LIMIT}
              disabled={isLoading || disabled}
              placeholder="Example: A website for a specialty coffee roastery in Cairo with our beans and prices, brewing guides, wholesale orders, and our story. Modern and warm, with a deep red."
              className="theme-input mt-5 min-h-[260px] w-full resize-none rounded-[26px] px-5 py-4 text-base leading-8 placeholder:text-slate-400"
            />

            <BriefDetails answers={answers} onChange={setAnswers} disabled={isLoading || disabled} />

            <ImageAttachments
              images={images}
              onChange={setImages}
              disabled={isLoading || disabled}
              hint="Add photos, a logo, or a screenshot of a design you like. The site is built around them."
            />

            <div className="theme-dark-panel mt-5 grid gap-3 rounded-[26px] px-4 py-4 text-slate-200 md:grid-cols-3">
              {OUTPUT_PREVIEWS.map((item) => (
                <div key={item} className="flex items-start gap-2 text-sm leading-6">
                  <span className="mt-1 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] text-[#eadbcb]">
                    ✓
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Want a shortcut? Use one of the quick-start prompts below and customize it before generating.
            </p>
            <button
              type="submit"
              disabled={!idea.trim() || isLoading || disabled}
              className="theme-button-primary inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-sm font-semibold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? 'Generating your site...' : 'Generate my website'}
              <ArrowGlyph />
            </button>
          </div>
        </form>

        <aside className="glass-panel rounded-[34px] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="theme-eyebrow text-xs font-semibold uppercase tracking-[0.24em]">
                Quick starts
              </p>
              <h3 className="mt-3 text-2xl font-bold text-slate-950 dark:text-slate-50">Prompts to start from</h3>
              <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
                Choose one to instantly fill the main prompt, then edit it to match your business.
              </p>
            </div>
            <div className="theme-icon-badge hidden h-12 w-12 items-center justify-center rounded-2xl sm:inline-flex">
              <CompassGlyph />
            </div>
          </div>

          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            {EXAMPLE_IDEAS.map((example, index) => (
              <button
                key={example.title}
                type="button"
                disabled={isLoading || disabled}
                onClick={() => setIdea(example.prompt)}
                className="theme-card group block w-full rounded-[26px] px-4 py-4 text-left transition hover:-translate-y-0.5 hover:border-[rgba(83,119,153,0.34)] hover:bg-[rgba(241,246,250,0.94)] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:border-[rgba(90,165,255,0.3)] dark:hover:bg-[rgba(15,23,42,0.6)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[rgba(83,119,153,0.1)] text-sm font-bold text-[color:var(--brand-secondary-strong)] transition group-hover:bg-white">
                      0{index + 1}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{example.title}</span>
                  </div>
                  <ArrowGlyph className="h-4 w-4 text-slate-300 transition group-hover:text-[color:var(--brand-accent)]" />
                </div>
                <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">{example.prompt}</p>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function SparkGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="m12 2 1.7 5.3L19 9l-5.3 1.7L12 16l-1.7-5.3L5 9l5.3-1.7L12 2Z" />
    </svg>
  );
}

function CompassGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8">
      <circle cx="12" cy="12" r="8.25" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m14.75 9.25-1.95 4.05-4.05 1.95 1.95-4.05 4.05-1.95Z" />
    </svg>
  );
}

function ArrowGlyph({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.75 12H19.25" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m13.75 6.75 5.5 5.25-5.5 5.25" />
    </svg>
  );
}
