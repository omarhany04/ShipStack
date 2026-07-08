'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { site } from '@/content/site';
import { models, type FieldMeta, type ModelMeta } from '@/lib/models';
import { formatValue, readJson, type CollectionPage, type Row } from './format';

const PAGE_SIZE = 12;
const VISIBLE_COLUMNS = 5;
const MAX_CHOICES = 100;

function toInputValue(field: FieldMeta, value: unknown) {
  if (value === null || value === undefined) {
    return '';
  }
  return field.type === 'date' ? String(value).slice(0, 10) : String(value);
}

function useRelatedTitles(model: ModelMeta) {
  const [titles, setTitles] = useState<Record<string, Row[]>>({});

  useEffect(() => {
    let active = true;
    const slugs = [...new Set(model.fields.flatMap((field) => (field.relation ? [field.relation] : [])))];

    void Promise.all(
      slugs.map(async (slug) => {
        const response = await fetch(`/api/${slug}?pageSize=${MAX_CHOICES}`, { cache: 'no-store' });
        return [slug, (await readJson<CollectionPage>(response)).items] as const;
      })
    )
      .then((entries) => active && setTitles(Object.fromEntries(entries)))
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [model]);

  return titles;
}

function getTitle(slug: string | undefined, row: Row | undefined) {
  const related = models.find((entry) => entry.slug === slug);
  return row && related ? String(row[related.titleField] ?? row.id) : '';
}

export function Collection({ model }: { model: ModelMeta }) {
  const labels = site.labels.workspace;
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CollectionPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const related = useRelatedTitles(model);
  const endpoint = `/api/${model.slug}`;
  const columns = model.fields.filter((field) => field.type !== 'text').slice(0, VISIBLE_COLUMNS);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), search: query });
        const response = await fetch(`${endpoint}?${params}`, { cache: 'no-store', signal });
        setData(await readJson<CollectionPage>(response));
        setError(null);
      } catch (reason) {
        if (!signal?.aborted) {
          setError(reason instanceof Error ? reason.message : labels.loadFailed);
        }
      }
    },
    [endpoint, labels.loadFailed, page, query]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function openForm(row: Row | null) {
    setEditing(row);
    setFormError(null);
    dialogRef.current?.showModal();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      model.fields.map((field) => [
        field.name,
        field.type === 'boolean' ? form.get(field.name) === 'on' : form.get(field.name),
      ])
    );

    setSaving(true);
    setFormError(null);
    try {
      const response = await fetch(editing ? `${endpoint}/${editing.id}` : endpoint, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      await readJson(response);
      dialogRef.current?.close();
      await load();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : labels.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(row: Row) {
    if (!window.confirm(labels.confirmRemove)) {
      return;
    }

    try {
      const response = await fetch(`${endpoint}/${row.id}`, { method: 'DELETE' });
      if (!response.ok) {
        await readJson(response);
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : labels.saveFailed);
    }
  }

  function renderCell(field: FieldMeta, row: Row) {
    if (field.relation) {
      const match = related[field.relation]?.find((entry) => entry.id === row[field.name]);
      return getTitle(field.relation, match) || formatValue(field, row[field.name]);
    }
    return field.options ? (
      <span className="badge">{formatValue(field, row[field.name])}</span>
    ) : (
      formatValue(field, row[field.name])
    );
  }

  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="field w-full max-w-xs">
          <span className="sr-only">{labels.search}</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={labels.search} />
        </label>
        <button type="button" onClick={() => openForm(null)} className="btn btn-primary btn-small">
          {labels.add}
        </button>
      </div>

      {error ? (
        <div role="alert" className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
          <p>{error}</p>
          <button type="button" onClick={() => void load()} className="btn btn-outline btn-small">
            {labels.retry}
          </button>
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto border-y border-line">
        <table className="w-full min-w-[40rem] text-start text-sm">
          <thead>
            <tr className="border-b border-line text-soft">
              {columns.map((field) => (
                <th key={field.name} scope="col" className="py-3 pe-6 text-start font-medium">
                  {field.label}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">{labels.edit}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data?.items.map((row) => (
              <tr key={row.id}>
                {columns.map((field) => (
                  <td key={field.name} className={`max-w-[18rem] truncate py-4 pe-6 ${field.name === model.titleField ? 'font-semibold' : ''} ${field.type === 'number' ? 'tabular-nums' : ''}`}>
                    {renderCell(field, row)}
                  </td>
                ))}
                <td className="whitespace-nowrap py-2 text-end">
                  <button type="button" onClick={() => openForm(row)} className="px-3 py-2 font-medium text-accent-ink hover:underline">
                    {labels.edit}
                  </button>
                  <button type="button" onClick={() => void handleRemove(row)} className="px-3 py-2 text-soft hover:underline">
                    {labels.remove}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data && !error ? <p className="py-10 text-soft">{labels.loading}</p> : null}
        {data?.items.length === 0 ? <p className="py-10 text-soft">{query ? labels.noResults : labels.empty}</p> : null}
      </div>

      {pageCount > 1 ? (
        <div className="mt-6 flex items-center justify-between gap-4 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn btn-outline btn-small">
            {labels.previous}
          </button>
          <span className="tabular-nums">
            {page} / {pageCount}
          </span>
          <button type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)} className="btn btn-outline btn-small">
            {labels.next}
          </button>
        </div>
      ) : null}

      <dialog ref={dialogRef} className="form-dialog tone-base" aria-label={editing ? labels.edit : labels.add}>
        <form key={editing?.id ?? 'new'} onSubmit={handleSubmit} className="p-6 sm:p-8">
          <h2 className="heading-3 text-2xl">{editing ? labels.edit : labels.add}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {model.fields.map((field) => (
              <FieldInput key={field.name} field={field} value={editing?.[field.name]} choices={related[field.relation ?? ''] ?? []} />
            ))}
          </div>
          {formError ? (
            <p role="alert" className="mt-5 font-medium">
              {formError}
            </p>
          ) : null}
          <div className="mt-8 flex gap-3">
            <button type="submit" disabled={saving} className="btn btn-primary btn-small">
              {labels.save}
            </button>
            <button type="button" onClick={() => dialogRef.current?.close()} className="btn btn-outline btn-small">
              {labels.cancel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function FieldInput({ field, value, choices }: { field: FieldMeta; value: unknown; choices: Row[] }) {
  const defaultValue = toInputValue(field, value);

  if (field.type === 'boolean') {
    return (
      <label className="flex items-center gap-3 sm:col-span-2">
        <input type="checkbox" name={field.name} defaultChecked={value === true} className="h-5 w-5" />
        <span>{field.label}</span>
      </label>
    );
  }

  if (field.type === 'text') {
    return (
      <label className="field sm:col-span-2">
        <span>{field.label}</span>
        <textarea name={field.name} rows={4} defaultValue={defaultValue} required={field.required} />
      </label>
    );
  }

  if (field.relation || field.options) {
    const options = field.relation
      ? choices.map((row) => ({ value: row.id, label: getTitle(field.relation, row) }))
      : [...new Set([...(field.options ?? []), defaultValue])].filter(Boolean).map((option) => ({ value: option, label: option }));
    return (
      <label className="field">
        <span>{field.label}</span>
        <select key={options.length} name={field.name} defaultValue={defaultValue} required={field.required}>
          <option value="">{site.labels.workspace.choose}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className="field">
      <span>{field.label}</span>
      <input
        name={field.name}
        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
        step={field.type === 'number' ? 'any' : undefined}
        defaultValue={defaultValue}
        required={field.required}
      />
    </label>
  );
}
