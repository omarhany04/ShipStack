'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { readImage, type ImageAttachment } from '@/lib/image-upload';
import type { Blueprint } from '@/validators/blueprint.validator';

interface DetailsTabProps {
  blueprint: Blueprint;
  isUpdating: boolean;
  onPatch: (patch: Record<string, unknown>, images?: ImageAttachment[]) => Promise<void>;
}

const FIELDS = [
  { key: 'name', label: 'Business name', type: 'text' },
  { key: 'tagline', label: 'Tagline', type: 'text' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'whatsapp', label: 'WhatsApp number', type: 'tel', hint: 'With country code. Adds a chat button to every page.' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'address', label: 'Address', type: 'text', hint: 'Visitors can open it in Google Maps.' },
  { key: 'hours', label: 'Opening hours', type: 'text' },
  { key: 'instagram', label: 'Instagram', type: 'text', profile: 'https://instagram.com/' },
  { key: 'facebook', label: 'Facebook', type: 'text', profile: 'https://facebook.com/' },
  { key: 'tiktok', label: 'TikTok', type: 'text', profile: 'https://tiktok.com/@' },
  { key: 'linkedin', label: 'LinkedIn', type: 'text', profile: 'https://linkedin.com/in/' },
] as const;

type Values = Record<string, string>;

/** Accepts a full address, an address without https, or just the account name. */
function toProfileUrl(value: string, base: string) {
  const text = value.trim();
  if (!text || /^https:\/\//i.test(text)) {
    return text;
  }
  return /^(http:\/\/|www\.)|^[\w-]+\.\w+\//i.test(text)
    ? `https://${text.replace(/^http:\/\//i, '')}`
    : `${base}${encodeURIComponent(text.replace(/^@/, ''))}`;
}

function readValues(blueprint: Blueprint): Values {
  const content = blueprint.site?.content;
  return {
    name: content?.name ?? '',
    tagline: content?.tagline ?? '',
    ...Object.fromEntries(FIELDS.slice(2).map(({ key }) => [key, (content?.contact as Values | undefined)?.[key] ?? ''])),
  };
}

export default function DetailsTab({ blueprint, isUpdating, onPatch }: DetailsTabProps) {
  const saved = useMemo(() => readValues(blueprint), [blueprint]);
  const [values, setValues] = useState(saved);
  const [logoError, setLogoError] = useState<string | null>(null);
  const logo = blueprint.site?.content.logo;

  useEffect(() => setValues(saved), [saved]);

  const changed = FIELDS.filter(({ key }) => values[key].trim() !== saved[key]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const entries = changed.map((field) => [
      field.key,
      'profile' in field ? toProfileUrl(values[field.key], field.profile) : values[field.key].trim(),
    ]);
    const { name, tagline, ...contact } = Object.fromEntries(entries) as Values;
    void onPatch({ brand: { ...(name ? { name } : {}), ...(tagline ? { tagline } : {}), contact } });
  }

  async function handleLogo(file: File | undefined) {
    if (!file) {
      return;
    }
    try {
      setLogoError(null);
      await onPatch({ brand: {} }, [await readImage(file)]);
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : 'The logo could not be read.');
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={isUpdating} className="space-y-4 disabled:opacity-60">
        <legend className="text-sm leading-6 text-slate-600 dark:text-slate-300">
          Real details, used exactly as you type them. Leave out what you do not want to show.
        </legend>

        <div>
          <label className="theme-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm focus-within:ring-2 focus-within:ring-[color:var(--brand-accent)]">
            <span className="font-semibold text-slate-900 dark:text-slate-100">Logo</span>
            <span className="theme-link font-semibold">{logo ? 'Replace' : 'Upload'}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                void handleLogo(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
          {logoError ? <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{logoError}</p> : null}
        </div>

        {FIELDS.map((field) => (
          <label key={field.key} className="block text-sm">
            <span className="font-semibold text-slate-900 dark:text-slate-100">{field.label}</span>
            <input
              type={field.type}
              value={values[field.key]}
              onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
              maxLength={field.key === 'name' ? 60 : field.key === 'tagline' ? 140 : 160}
              required={field.key === 'name' || field.key === 'tagline'}
              dir="auto"
              className="theme-input mt-1.5 w-full rounded-xl px-3.5 py-2.5"
            />
            {'hint' in field ? <span className="mt-1 block text-slate-500 dark:text-slate-400">{field.hint}</span> : null}
          </label>
        ))}

        <button
          type="submit"
          disabled={changed.length === 0}
          className="theme-button-primary sticky bottom-0 w-full rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          Put them on the site
        </button>
      </fieldset>
    </form>
  );
}
