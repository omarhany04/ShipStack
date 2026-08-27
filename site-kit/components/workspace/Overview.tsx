'use client';

import { useCallback, useEffect, useState } from 'react';
import { site } from '@/content/site';
import type { ModelMeta } from '@/lib/models';
import { formatValue, readJson, type CollectionPage } from './format';

interface Summary {
  model: ModelMeta;
  page: CollectionPage;
}

const SAMPLE_SIZE = 100;

function countByOption({ model, page }: Summary) {
  const field = model.fields.find((entry) => entry.options?.length);
  if (!field) {
    return null;
  }

  const counts = new Map<string, number>();
  for (const row of page.items) {
    const key = String(row[field.name] ?? '');
    if (key) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const entries = [...counts].sort((left, right) => right[1] - left[1]);
  return entries.length > 1 ? { field, entries } : null;
}

export function Overview({ models }: { models: ModelMeta[] }) {
  const labels = site.labels.workspace;
  const [summaries, setSummaries] = useState<Summary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSummaries(
        await Promise.all(
          models.map(async (model) => ({
            model,
            page: await readJson<CollectionPage>(
              await fetch(`/api/${model.slug}?pageSize=${SAMPLE_SIZE}`, { cache: 'no-store' })
            ),
          }))
        )
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : labels.loadFailed);
    }
  }, [labels.loadFailed, models]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div role="alert" className="card p-7">
        <p>{error}</p>
        <button type="button" onClick={() => void load()} className="btn btn-outline btn-small mt-5">
          {labels.retry}
        </button>
      </div>
    );
  }

  if (!summaries) {
    return <p className="text-soft">{labels.loading}</p>;
  }

  const breakdowns = summaries.flatMap((summary) => {
    const breakdown = countByOption(summary);
    return breakdown ? [{ ...breakdown, model: summary.model }] : [];
  });
  const recent = summaries.filter((summary) => summary.page.items.length > 0).slice(0, 4);

  return (
    <div className="space-y-10">
      <dl className="grid grid-cols-2 gap-px overflow-hidden border border-line bg-line lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] [&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
        {summaries.map(({ model, page }) => (
          <div key={model.slug} className="flex flex-col-reverse justify-end bg-page p-5">
            <dt className="mt-1 text-sm text-soft">{model.label}</dt>
            <dd className="stat-value text-3xl">{page.total.toLocaleString(site.language)}</dd>
          </div>
        ))}
      </dl>

      {breakdowns.length > 0 ? (
        <div className="grid gap-6 xl:grid-cols-2">
          {breakdowns.slice(0, 2).map(({ model, field, entries }) => (
            <section key={model.slug} className="card p-6">
              <h2 className="heading-3">
                {model.label} {labels.by} {field.label}
              </h2>
              <ul className="mt-6 space-y-4">
                {entries.map(([name, count]) => (
                  <li key={name}>
                    <div className="flex justify-between gap-4 text-sm">
                      <span>{name}</span>
                      <span className="tabular-nums">{count}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-accent-ink" style={{ width: `${(count / entries[0][1]) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        {recent.map(({ model, page }) => {
          const detail = model.fields.find((field) => field.name !== model.titleField && field.type !== 'relation' && field.type !== 'text');
          return (
            <section key={model.slug}>
              <h2 className="heading-3">
                {model.label}: {labels.recent}
              </h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {page.items.slice(0, 5).map((row) => (
                  <li key={row.id} className="flex justify-between gap-6 py-3">
                    <span className="truncate">{formatValue(undefined, row[model.titleField])}</span>
                    {detail ? <span className="shrink-0 text-soft">{formatValue(detail, row[detail.name])}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
