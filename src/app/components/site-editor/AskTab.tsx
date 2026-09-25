'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ImageAttachment } from '@/lib/image-upload';
import { getSiteSuggestions, type SiteSuggestion } from '@/lib/site-suggestions';
import type { Blueprint } from '@/validators/blueprint.validator';
import ImageAttachments from '../ImageAttachments';

interface AskTabProps {
  blueprint: Blueprint;
  isUpdating: boolean;
  onAsk: (prompt: string, images: ImageAttachment[]) => Promise<void>;
}

const PROMPT_LIMIT = 4000;

export default function AskTab({ blueprint, isUpdating, onAsk }: AskTabProps) {
  const [prompt, setPrompt] = useState('');
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const sent = useRef<{ prompt: string; blueprint: Blueprint } | null>(null);
  const groups = useMemo(() => getSiteSuggestions(blueprint), [blueprint]);

  // The text is only cleared once the change is on the site, so a failed request can be sent again.
  useEffect(() => {
    if (sent.current && sent.current.blueprint !== blueprint) {
      const { prompt: done } = sent.current;
      sent.current = null;
      setPrompt((current) => (current === done ? '' : current));
      setImages([]);
    }
  }, [blueprint]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (prompt.trim() && !isUpdating) {
      sent.current = { prompt, blueprint };
      void onAsk(prompt.trim(), images);
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      submit();
    }
  }

  function toggle(suggestion: SiteSuggestion) {
    const isPicked = prompt.includes(suggestion.prompt);
    const next = isPicked
      ? prompt.replace(suggestion.prompt, '').replace(/\n{2,}/g, '\n').trim()
      : [prompt.trim(), suggestion.prompt].filter(Boolean).join('\n');
    setPrompt(next.slice(0, PROMPT_LIMIT));

    if (suggestion.needsDetails && !isPicked) {
      // Puts the cursor behind the first blank.
      requestAnimationFrame(() => {
        const input = inputRef.current;
        const start = next.indexOf(suggestion.prompt);
        const blank = next.slice(start).search(/: (\n|$)|"\.\.\."/);
        const position = blank < 0 ? next.length : start + blank + 2;
        input?.focus();
        input?.setSelectionRange(position, position);
      });
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit}>
        <label htmlFor="change-request" className="text-base font-semibold text-slate-950 dark:text-slate-50">
          What should change?
        </label>
        <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
          Write in any language. Whatever you do not mention stays as it is.
        </p>
        <textarea
          ref={inputRef}
          id="change-request"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={PROMPT_LIMIT}
          rows={5}
          dir="auto"
          placeholder="Example: Add a page for corporate orders, and make the header green."
          className="theme-input mt-3 w-full rounded-[20px] px-4 py-3 text-sm leading-7"
        />
        <ImageAttachments images={images} onChange={setImages} disabled={isUpdating} hint="Say where new pictures belong." />
        <button
          type="submit"
          disabled={!prompt.trim() || isUpdating}
          className="theme-button-primary mt-4 w-full rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isUpdating ? 'Applying the change...' : 'Apply the change'}
        </button>
      </form>

      {groups.map((group) => (
        <div key={group.title}>
          <h4 className="text-sm font-semibold text-slate-950 dark:text-slate-50">{group.title}</h4>
          <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{group.hint}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {group.suggestions.map((suggestion) => {
              const isPicked = prompt.includes(suggestion.prompt);
              return (
                <button
                  key={suggestion.id}
                  type="button"
                  aria-pressed={isPicked}
                  title={suggestion.prompt}
                  onClick={() => toggle(suggestion)}
                  className={`rounded-full border px-3.5 py-2 text-start text-sm font-medium transition ${
                    isPicked
                      ? 'border-transparent bg-[color:var(--brand-ink)] text-white dark:text-slate-950'
                      : 'border-slate-300 text-slate-700 hover:border-slate-500 dark:border-slate-600 dark:text-slate-200 dark:hover:border-slate-400'
                  }`}
                >
                  {isPicked ? '✓' : '+'} {suggestion.title}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
