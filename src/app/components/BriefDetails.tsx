'use client';

import { useState } from 'react';

export interface BriefAnswers {
  name: string;
  city: string;
  phone: string;
  color: string;
  mode: string;
  language: string;
}

export const EMPTY_ANSWERS: BriefAnswers = { name: '', city: '', phone: '', color: '', mode: '', language: '' };

const MODES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];
const LANGUAGES = [
  { id: 'Arabic', label: 'العربية' },
  { id: 'English', label: 'English' },
];

/** Turns the answers into plain sentences, which every model and the offline writer understand. */
export function describeAnswers({ name, city, phone, color, mode, language }: BriefAnswers) {
  return [
    name.trim() && `The business is called "${name.trim()}".`,
    city.trim() && `It is in ${city.trim()}.`,
    phone.trim() && `Phone: ${phone.trim()}.`,
    color && `Main colour: ${color}.`,
    mode && `Use a ${mode} theme.`,
    language && `Write the site in ${language}.`,
  ]
    .filter(Boolean)
    .join('\n');
}

interface BriefDetailsProps {
  answers: BriefAnswers;
  onChange: (answers: BriefAnswers) => void;
  disabled?: boolean;
}

export default function BriefDetails({ answers, onChange, disabled }: BriefDetailsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const count = Object.values(answers).filter(Boolean).length;
  const set = (key: keyof BriefAnswers, value: string) => onChange({ ...answers, [key]: value });

  return (
    <details
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className="theme-card mt-4 rounded-[24px] px-4 py-4"
    >
      <summary className="cursor-pointer text-sm font-semibold text-slate-900 dark:text-slate-100">
        Add details{count > 0 ? ` (${count} added)` : ' (optional)'}
        <span className="mt-1 block font-normal leading-6 text-slate-500 dark:text-slate-400">
          Name, city, colour, and language. Skip anything you have not decided.
        </span>
      </summary>

      <fieldset disabled={disabled} className="mt-4 grid gap-4 sm:grid-cols-3">
        <TextField label="Business name" value={answers.name} onChange={(value) => set('name', value)} />
        <TextField label="City" value={answers.city} onChange={(value) => set('city', value)} />
        <TextField label="Phone" type="tel" value={answers.phone} onChange={(value) => set('phone', value)} />

        <div className="text-sm">
          <span className="font-semibold text-slate-900 dark:text-slate-100">Main colour</span>
          <div className="mt-1.5 flex items-center gap-3">
            <input
              type="color"
              aria-label="Main colour"
              value={answers.color || '#1d4ed8'}
              onChange={(event) => set('color', event.target.value)}
              className="h-11 w-14 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-1 dark:border-slate-600"
            />
            {answers.color ? (
              <button type="button" onClick={() => set('color', '')} className="theme-link font-semibold">
                Let ShipStack choose
              </button>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">ShipStack chooses</span>
            )}
          </div>
        </div>
        <Options label="Background" options={MODES} value={answers.mode} onChange={(value) => set('mode', value)} />
        <Options label="Language" options={LANGUAGES} value={answers.language} onChange={(value) => set('language', value)} />
      </fieldset>
    </details>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="text-sm">
      <span className="font-semibold text-slate-900 dark:text-slate-100">{label}</span>
      <input
        type={type}
        value={value}
        maxLength={60}
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
        className="theme-input mt-1.5 w-full rounded-xl px-3.5 py-2.5"
      />
    </label>
  );
}

function Options({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ id: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="text-sm">
      <span className="font-semibold text-slate-900 dark:text-slate-100">{label}</span>
      <div className="mt-1.5 flex gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(value === option.id ? '' : option.id)}
            className={`min-h-[2.75rem] rounded-full border px-4 font-medium transition ${
              value === option.id
                ? 'border-transparent bg-[color:var(--brand-ink)] text-white dark:text-slate-950'
                : 'border-slate-300 text-slate-700 hover:border-slate-500 dark:border-slate-600 dark:text-slate-200'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
