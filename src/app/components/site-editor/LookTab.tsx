'use client';

import { useEffect, useState } from 'react';
import { DIRECTION_IDS } from '@/generator/site/directions';
import type { Blueprint } from '@/validators/blueprint.validator';

interface LookTabProps {
  blueprint: Blueprint;
  isUpdating: boolean;
  onPatch: (patch: Record<string, unknown>) => Promise<void>;
}

const COLORS: Array<[name: string, hex: string]> = [
  ['Red', '#b91c2b'], ['Burgundy', '#7b1e33'], ['Coral', '#d9573f'], ['Orange', '#d9610f'],
  ['Gold', '#a67c1f'], ['Olive', '#5b6324'], ['Green', '#1f7a4d'], ['Forest', '#14532d'],
  ['Teal', '#0f766e'], ['Sky', '#2f86c5'], ['Blue', '#1d4ed8'], ['Navy', '#1e2f57'],
  ['Purple', '#6d3fa8'], ['Pink', '#c2417c'], ['Brown', '#6f4323'], ['Charcoal', '#27272a'],
];
const MODES = [
  { id: 'white', label: 'White' },
  { id: 'paper', label: 'Paper' },
  { id: 'tinted', label: 'Soft tint' },
  { id: 'night', label: 'Night' },
  { id: 'deep', label: 'Deep colour' },
];
const CORNERS = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'soft', label: 'Soft' },
  { id: 'round', label: 'Round' },
];
const HEADERS = [
  { id: 'bar', label: 'Classic' },
  { id: 'centered', label: 'Centred logo' },
  { id: 'split', label: 'Menu left' },
  { id: 'pill', label: 'Floating' },
];
const STYLES: Record<string, [name: string, mood: string]> = {
  atelier: ['Atelier', 'Quiet luxury'],
  gazette: ['Gazette', 'Magazine'],
  swiss: ['Swiss', 'Strict grid'],
  brut: ['Brut', 'Loud and bold'],
  soft: ['Soft', 'Friendly'],
  noir: ['Noir', 'Cinematic'],
  deco: ['Deco', 'Elegant capitals'],
  botanic: ['Botanic', 'Natural'],
  kinetic: ['Kinetic', 'Sporty'],
  civic: ['Civic', 'Clear and trusted'],
  studio: ['Studio', 'Playful'],
  heritage: ['Heritage', 'Classical'],
  signal: ['Signal', 'Product and tech'],
  coast: ['Coast', 'Airy'],
};

export default function LookTab({ blueprint, isUpdating, onPatch }: LookTabProps) {
  const theme = blueprint.site?.theme;
  const [custom, setCustom] = useState(theme?.primary ?? '#1d4ed8');

  const [second, setSecond] = useState(theme?.accent ?? '#a67c1f');

  useEffect(() => {
    if (theme) {
      setCustom(theme.primary);
      setSecond(theme.accent ?? '#a67c1f');
    }
  }, [theme]);

  if (!theme) {
    return null;
  }

  const patchTheme = (patch: Record<string, unknown>) => void onPatch({ theme: patch });

  return (
    <fieldset disabled={isUpdating} className="space-y-7 disabled:opacity-60">
      <legend className="sr-only">Look of the site</legend>

      <div>
        <h4 className="text-sm font-semibold text-slate-950 dark:text-slate-50">Main colour</h4>
        <div className="mt-3 grid grid-cols-8 gap-2">
          {COLORS.map(([name, hex]) => (
            <button
              key={hex}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={theme.primary.toLowerCase() === hex}
              onClick={() => patchTheme({ primary: hex })}
              style={{ backgroundColor: hex }}
              className="aspect-square rounded-full ring-offset-2 transition hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-slate-900 dark:ring-offset-slate-900 dark:aria-pressed:ring-white"
            />
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <label className="flex flex-1 items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="color"
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-1 dark:border-slate-600"
            />
            Your exact colour
          </label>
          <button
            type="button"
            disabled={custom.toLowerCase() === theme.primary.toLowerCase()}
            onClick={() => patchTheme({ primary: custom })}
            className="theme-button-secondary rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Use it
          </button>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <label className="flex flex-1 items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="color"
              value={second}
              onChange={(event) => setSecond(event.target.value)}
              className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-1 dark:border-slate-600"
            />
            Second colour for details
          </label>
          {theme.accent ? (
            <button type="button" onClick={() => patchTheme({ accent: '' })} className="theme-link px-2 text-sm font-semibold">
              Remove
            </button>
          ) : null}
          <button
            type="button"
            disabled={second.toLowerCase() === theme.accent?.toLowerCase()}
            onClick={() => patchTheme({ accent: second })}
            className="theme-button-secondary rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Use it
          </button>
        </div>
      </div>

      <Choices title="Background" options={MODES} value={theme.background ? null : theme.mode} onChoose={(mode) => patchTheme({ mode })} />
      <Choices title="Corners" options={CORNERS} value={theme.corners} onChoose={(corners) => patchTheme({ corners })} />
      <Choices title="Header" options={HEADERS} value={blueprint.site?.content.header ?? null} onChoose={(header) => patchTheme({ header })} />

      <div>
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-slate-950 dark:text-slate-50">Style</h4>
          <button
            type="button"
            onClick={() => void onPatch({ redesign: true })}
            className="theme-link text-sm font-semibold underline-offset-4 hover:underline"
          >
            Surprise me
          </button>
        </div>
        <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
          New fonts, layouts, and movement. Your text, photos, and colour stay.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DIRECTION_IDS.map((id) => {
            const [name, mood] = STYLES[id] ?? [id, ''];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={theme.direction === id}
                onClick={() => void onPatch({ theme: { direction: id }, redesign: true })}
                className="theme-card rounded-2xl px-4 py-3 text-start transition hover:-translate-y-0.5 aria-pressed:ring-2 aria-pressed:ring-[color:var(--brand-accent)]"
              >
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{name}</span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{mood}</span>
              </button>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}

function Choices({
  title,
  options,
  value,
  onChoose,
}: {
  title: string;
  options: Array<{ id: string; label: string }>;
  value: string | null;
  onChoose: (id: string) => void;
}) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-slate-950 dark:text-slate-50">{title}</h4>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChoose(id)}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
              value === id
                ? 'border-transparent bg-[color:var(--brand-ink)] text-white dark:text-slate-950'
                : 'border-slate-300 text-slate-700 hover:border-slate-500 dark:border-slate-600 dark:text-slate-200 dark:hover:border-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
