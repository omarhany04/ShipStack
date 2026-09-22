'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { INQUIRY_MODEL, MAX_CLIENT_RECORDS, resolveModels, type ResolvedField, type ResolvedModel } from '@/generator/site/schema';
import type { SampleRecord } from '@/generator/site/types';
import { parseCsv, toCsv } from '@/lib/csv';
import type { Blueprint, BlueprintDataModel, BlueprintField } from '@/validators/blueprint.validator';

interface SiteDatabaseProps {
  blueprint: Blueprint;
  onPatch?: (patch: Record<string, unknown>) => Promise<void>;
  isUpdating?: boolean;
  editHref?: string;
}

type Records = Record<string, SampleRecord[]>;

const FIELD_TYPES: Array<[type: BlueprintField['type'], label: string]> = [
  ['string', 'Text'],
  ['number', 'Number'],
  ['date', 'Date'],
  ['boolean', 'Yes or no'],
];

const BUTTON = 'theme-button-secondary rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50';
const CELL =
  'w-full min-w-[9rem] rounded-lg border border-transparent bg-transparent px-2.5 py-2 text-sm text-slate-900 hover:border-slate-300 focus:border-[color:var(--brand-accent)] focus:outline-none read-only:hover:border-transparent dark:text-slate-100 dark:hover:border-slate-600';

/** Names in code are Latin. Labels in other scripts get a numbered name and keep their label. */
function createName(label: string, prefix: string, taken: string[], isType: boolean) {
  const words = label.normalize('NFKD').replace(/[^a-zA-Z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean);
  const joined = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('').slice(0, 40);
  const cased = isType ? joined : joined.charAt(0).toLowerCase() + joined.slice(1);
  const base = /^[a-zA-Z]/.test(cased) ? cased : '';
  const used = new Set([...taken, 'id', 'createdAt', 'updatedAt'].map((name) => name.toLowerCase()));
  for (let index = base ? 1 : taken.length + 1; ; index += 1) {
    const name = base ? `${base}${index > 1 ? index : ''}` : `${prefix}${index}`;
    if (!used.has(name.toLowerCase())) {
      return name;
    }
  }
}

function getTitle(record: SampleRecord, model: ResolvedModel) {
  return String(record[model.titleField] || record.id);
}

export default function SiteDatabase({ blueprint, onPatch, isUpdating = false, editHref }: SiteDatabaseProps) {
  const [isOpen, setIsOpen] = useState(false);
  const count = blueprint.dataModels.length;

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className="theme-button-secondary rounded-full px-5 py-3 text-start text-sm font-semibold">
        Data
        <span className="ms-2 font-medium text-slate-500 dark:text-slate-400">{count} tables</span>
      </button>
      {isOpen
        ? createPortal(
            <DatabaseDialog
              blueprint={blueprint}
              onPatch={onPatch}
              isUpdating={isUpdating}
              editHref={editHref}
              onClose={() => setIsOpen(false)}
            />,
            document.body
          )
        : null}
    </>
  );
}

function DatabaseDialog({
  blueprint,
  onPatch,
  isUpdating,
  editHref,
  onClose,
}: SiteDatabaseProps & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [models, setModels] = useState<BlueprintDataModel[]>(blueprint.dataModels);
  const [records, setRecords] = useState<Records>(blueprint.site?.samples ?? {});
  const [selected, setSelected] = useState(blueprint.dataModels[0]?.name ?? '');
  const [view, setView] = useState<'records' | 'fields'>('records');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const isDirty = models !== blueprint.dataModels || records !== (blueprint.site?.samples ?? records);
  const canEdit = Boolean(onPatch);
  const resolved = useMemo(() => resolveModels({ ...blueprint, dataModels: models }), [blueprint, models]);
  const model = resolved.find((entry) => entry.name === selected) ?? resolved[0];
  const source = models.find((entry) => entry.name === model?.name);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  // A saved change comes back as a new blueprint.
  useEffect(() => {
    setModels(blueprint.dataModels);
    setRecords(blueprint.site?.samples ?? {});
  }, [blueprint]);

  function close() {
    if (!isDirty || window.confirm('Close without saving your changes to the data?')) {
      onClose();
    }
  }

  function save() {
    const removeModels = blueprint.dataModels.filter((entry) => !models.some(({ name }) => name === entry.name)).map(({ name }) => name);
    const dataModels = models.filter((entry) => entry.name !== INQUIRY_MODEL && !blueprint.dataModels.includes(entry));
    setNotice(null);
    void onPatch?.({ dataModels, removeModels, records });
  }

  function updateModel(name: string, update: (entry: BlueprintDataModel) => BlueprintDataModel) {
    setModels((current) => current.map((entry) => (entry.name === name ? update(entry) : entry)));
  }

  function addTable() {
    const label = window.prompt('What should the table hold? For example: Suppliers')?.trim().slice(0, 60);
    if (!label) {
      return;
    }
    const name = createName(label, 'Table', models.map((entry) => entry.name), true);
    const isArabic = blueprint.site?.content.language === 'ar';
    setModels((current) => [
      ...current.filter((entry) => entry.name !== INQUIRY_MODEL),
      { name, label, fields: [{ name: 'name', label: isArabic ? 'الاسم' : 'Name', type: 'string', required: true }] },
      ...current.filter((entry) => entry.name === INQUIRY_MODEL),
    ]);
    setRecords((current) => ({ ...current, [name]: [] }));
    setSelected(name);
    setView('fields');
  }

  function removeTable(entry: ResolvedModel) {
    if (!window.confirm(`Delete "${entry.label}" and its ${records[entry.name]?.length ?? 0} records? It is gone for good once you save.`)) {
      return;
    }
    setModels((current) =>
      current
        .filter(({ name }) => name !== entry.name)
        .map((other) =>
          other.fields.some((field) => field.relation === entry.name)
            ? { ...other, fields: other.fields.filter((field) => field.relation !== entry.name) }
            : other
        )
    );
    setRecords(({ [entry.name]: _removed, ...rest }) => rest);
  }

  const rows = model ? (records[model.name] ?? []) : [];
  const query = search.trim().toLowerCase();

  return (
    <dialog
      ref={dialogRef}
      aria-label="Data of your site"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="m-auto h-[min(860px,94dvh)] max-h-none w-[min(1240px,96vw)] max-w-none overflow-hidden rounded-[28px] bg-[color:var(--surface-elevated,#fff)] p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex h-full flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="me-auto">
            <h2 className="text-xl font-bold">Data</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {canEdit
                ? 'The records your dashboard starts with. Replace the samples with your own.'
                : 'The records the dashboard starts with.'}
            </p>
          </div>
          {canEdit ? (
            <button type="button" onClick={save} disabled={!isDirty || isUpdating} className="theme-button-primary rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50">
              {isUpdating ? 'Saving...' : 'Save changes'}
            </button>
          ) : editHref ? (
            // A full page load, because the builder needs its own preview sandbox.
            <a href={editHref} className="theme-button-primary rounded-full px-5 py-2.5 text-sm font-semibold">
              Edit in the builder
            </a>
          ) : null}
          <button type="button" onClick={close} className={BUTTON}>
            Close
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav aria-label="Tables" className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 p-3 md:w-60 md:flex-col md:overflow-y-auto md:border-b-0 md:border-e dark:border-slate-700">
            {resolved.map((entry) => (
              <button
                key={entry.name}
                type="button"
                aria-current={entry.name === model?.name}
                onClick={() => {
                  setSelected(entry.name);
                  setSearch('');
                  setNotice(null);
                }}
                className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-start text-sm font-semibold transition ${
                  entry.name === model?.name ? 'bg-[color:var(--brand-ink)] text-white dark:text-slate-950' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span dir="auto">{entry.label}</span>
                <span className="font-medium opacity-70">{records[entry.name]?.length ?? 0}</span>
              </button>
            ))}
            {canEdit ? (
              <button type="button" onClick={addTable} disabled={isUpdating} className="theme-link shrink-0 rounded-xl px-3.5 py-2.5 text-start text-sm font-semibold">
                + New table
              </button>
            ) : null}
          </nav>

          {model && source ? (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-2 px-5 py-4">
                <div role="group" aria-label="View" className="me-auto flex gap-1">
                  {(['records', 'fields'] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      onClick={() => setView(id)}
                      className={`rounded-full px-4 py-2 text-sm font-semibold ${view === id ? 'bg-slate-200 dark:bg-slate-700' : 'text-slate-600 dark:text-slate-300'}`}
                    >
                      {id === 'records' ? 'Records' : 'Fields'}
                    </button>
                  ))}
                </div>
                {view === 'records' ? (
                  <input
                    type="search"
                    aria-label="Search records"
                    placeholder="Search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    dir="auto"
                    className="theme-input w-40 rounded-full px-4 py-2 text-sm"
                  />
                ) : null}
                <RecordFiles
                  model={model}
                  resolved={resolved}
                  rows={rows}
                  records={records}
                  canImport={canEdit && !isUpdating}
                  onImport={(imported) => {
                    setRecords((current) => ({ ...current, [model.name]: [...rows, ...imported].slice(0, MAX_CLIENT_RECORDS) }));
                    setView('records');
                  }}
                  onNotice={setNotice}
                />
                {canEdit && model.name !== INQUIRY_MODEL ? (
                  <button type="button" onClick={() => removeTable(model)} disabled={isUpdating || models.length <= 2} className="rounded-full px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50 dark:text-rose-400">
                    Delete table
                  </button>
                ) : null}
              </div>
              <p role="status" className="px-5 pb-3 text-sm text-slate-600 empty:hidden dark:text-slate-300">{notice}</p>

              <fieldset disabled={!canEdit || isUpdating} className="min-h-0 flex-1 overflow-auto px-5 pb-5">
                {view === 'records' ? (
                  <RecordTable
                    model={model}
                    resolved={resolved}
                    records={records}
                    rows={rows}
                    query={query}
                    direction={blueprint.site?.content.direction}
                    canEdit={canEdit}
                    onChange={(next) => setRecords((current) => ({ ...current, [model.name]: next }))}
                  />
                ) : (
                  <FieldList
                    source={source}
                    models={models}
                    canEdit={canEdit && source.name !== INQUIRY_MODEL}
                    onChange={(next) => updateModel(source.name, () => next)}
                  />
                )}
              </fieldset>
            </div>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}

function RecordTable({
  model,
  resolved,
  records,
  rows,
  query,
  direction,
  canEdit,
  onChange,
}: {
  model: ResolvedModel;
  resolved: ResolvedModel[];
  records: Records;
  rows: SampleRecord[];
  query: string;
  direction?: 'ltr' | 'rtl';
  canEdit: boolean;
  onChange: (rows: SampleRecord[]) => void;
}) {
  const visible = rows.filter((row) => !query || Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(query)));

  function addRecord() {
    const parentOf = (field: ResolvedField) => records[field.relation ?? '']?.[0]?.id ?? null;
    onChange([
      ...rows,
      {
        id: `${model.key}-${crypto.randomUUID().slice(0, 8)}`,
        ...Object.fromEntries(
          model.fields.map((field) => [
            field.name,
            field.type === 'boolean' ? false : field.type === 'relation' && field.required ? parentOf(field) : null,
          ])
        ),
      },
    ]);
  }

  return (
    <>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-600 dark:text-slate-300">
          No records yet.{canEdit ? ' Add one, or import a CSV file from Excel or Google Sheets.' : ''}
        </p>
      ) : (
        <table dir={direction} className="w-full border-collapse text-start">
          <thead className="sticky top-0 z-10 bg-white dark:bg-slate-900">
            <tr>
              {model.fields.map((field) => (
                <th key={field.name} scope="col" className="whitespace-nowrap px-2.5 py-2 text-start text-sm font-semibold text-slate-600 dark:text-slate-300">
                  <span dir="auto">{field.label}</span>
                </th>
              ))}
              {canEdit ? <th><span className="sr-only">Delete</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={String(row.id)} className="border-t border-slate-200 dark:border-slate-700">
                {model.fields.map((field) => (
                  <td key={field.name} className="p-1">
                    <RecordCell
                      field={field}
                      value={row[field.name] ?? null}
                      parent={resolved.find((entry) => entry.name === field.relation)}
                      parents={records[field.relation ?? ''] ?? []}
                      canEdit={canEdit}
                      onChange={(value) => onChange(rows.map((entry) => (entry === row ? { ...entry, [field.name]: value } : entry)))}
                    />
                  </td>
                ))}
                {canEdit ? (
                  <td className="p-1">
                    <button
                      type="button"
                      aria-label={`Delete ${getTitle(row, model)}`}
                      onClick={() => onChange(rows.filter((entry) => entry !== row))}
                      className="rounded-lg px-2.5 py-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950"
                    >
                      ✕
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length > 0 && visible.length === 0 ? <p className="py-8 text-center text-sm">No records match your search.</p> : null}
      {canEdit ? (
        <button type="button" onClick={addRecord} disabled={rows.length >= MAX_CLIENT_RECORDS} className={`${BUTTON} mt-4`}>
          + Add a record
        </button>
      ) : null}
    </>
  );
}

function RecordCell({
  field,
  value,
  parent,
  parents,
  canEdit,
  onChange,
}: {
  field: ResolvedField;
  value: SampleRecord[string];
  parent?: ResolvedModel;
  parents: SampleRecord[];
  canEdit: boolean;
  onChange: (value: SampleRecord[string]) => void;
}) {
  if (field.type === 'boolean') {
    return (
      <input
        type="checkbox"
        aria-label={field.label}
        checked={value === true}
        onChange={(event) => onChange(event.target.checked)}
        className="mx-2.5 h-5 w-5 accent-[color:var(--brand-ink)]"
      />
    );
  }
  if (field.type === 'relation' && parent) {
    return (
      <select aria-label={field.label} value={String(value ?? '')} onChange={(event) => onChange(event.target.value || null)} className={`${CELL} dark:bg-slate-900`}>
        {field.required && value ? null : <option value="" />}
        {parents.map((entry) => (
          <option key={String(entry.id)} value={String(entry.id)}>
            {getTitle(entry, parent)}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'text') {
    return (
      <textarea
        aria-label={field.label}
        value={String(value ?? '')}
        readOnly={!canEdit}
        rows={2}
        maxLength={500}
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
        className={`${CELL} min-w-[16rem]`}
      />
    );
  }
  return (
    <input
      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
      step="any"
      aria-label={field.label}
      value={field.type === 'date' ? String(value ?? '').slice(0, 10) : String(value ?? '')}
      readOnly={!canEdit}
      maxLength={500}
      dir={field.type === 'string' ? 'auto' : undefined}
      onChange={(event) =>
        onChange(field.type === 'number' ? (event.target.value === '' ? null : Number(event.target.value)) : event.target.value || null)
      }
      className={CELL}
    />
  );
}

function FieldList({
  source,
  models,
  canEdit,
  onChange,
}: {
  source: BlueprintDataModel;
  models: BlueprintDataModel[];
  canEdit: boolean;
  onChange: (model: BlueprintDataModel) => void;
}) {
  const [label, setLabel] = useState('');
  const [type, setType] = useState('string');
  const fields = source.fields.filter((field) => !['id', 'createdAt', 'updatedAt'].includes(field.name));
  const others = models.filter((entry) => entry.name !== source.name && entry.name !== INQUIRY_MODEL);
  const describe = (field: BlueprintField) =>
    field.type === 'relation'
      ? `Link to ${models.find((entry) => entry.name === field.relation)?.label ?? field.relation}`
      : FIELD_TYPES.find(([id]) => id === field.type)?.[1];
  const update = (name: string, change: Partial<BlueprintField>) =>
    onChange({ ...source, fields: source.fields.map((field) => (field.name === name ? { ...field, ...change } : field)) });

  function addField() {
    const [kind, target] = type.split(':');
    const relation = kind === 'relation' ? target : undefined;
    const name = createName(label, 'field', source.fields.map((field) => field.name), false);
    onChange({
      ...source,
      fields: [
        ...source.fields,
        { name, label: label.trim(), type: kind as BlueprintField['type'], required: false, ...(relation ? { relation } : {}) },
      ],
    });
    setLabel('');
  }

  return (
    <div className="max-w-2xl space-y-3">
      {canEdit ? (
        <label className="block text-sm font-semibold">
          Table name
          <input
            value={source.label ?? source.name}
            maxLength={60}
            dir="auto"
            onChange={(event) => onChange({ ...source, label: event.target.value })}
            className="theme-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-normal"
          />
        </label>
      ) : null}
      <ul className="divide-y divide-slate-200 dark:divide-slate-700">
        {fields.map((field) => (
          <li key={field.name} className="flex flex-wrap items-center gap-3 py-2">
            <input
              aria-label="Field name"
              value={field.label ?? field.name}
              readOnly={!canEdit}
              maxLength={60}
              dir="auto"
              onChange={(event) => update(field.name, { label: event.target.value })}
              className={`${CELL} flex-1 font-semibold`}
            />
            <span className="w-36 text-sm text-slate-600 dark:text-slate-300">{describe(field)}</span>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={field.required} onChange={(event) => update(field.name, { required: event.target.checked })} className="h-4 w-4 accent-[color:var(--brand-ink)]" />
              Required
            </label>
            {canEdit ? (
              <button
                type="button"
                aria-label={`Delete field ${field.label ?? field.name}`}
                disabled={fields.length <= 1}
                onClick={() => onChange({ ...source, fields: source.fields.filter((entry) => entry.name !== field.name) })}
                className="rounded-lg px-2.5 py-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 dark:hover:bg-rose-950"
              >
                ✕
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {canEdit ? (
        <div className="flex flex-wrap items-end gap-3 pt-2">
          <label className="flex-1 text-sm font-semibold">
            New field
            <input
              value={label}
              maxLength={60}
              dir="auto"
              placeholder="For example: Delivery date"
              onChange={(event) => setLabel(event.target.value)}
              className="theme-input mt-1.5 w-full min-w-[12rem] rounded-xl px-3.5 py-2.5 font-normal"
            />
          </label>
          <label className="text-sm font-semibold">
            Kind
            <select value={type} onChange={(event) => setType(event.target.value)} className="theme-input mt-1.5 block rounded-xl px-3.5 py-2.5 font-normal">
              {FIELD_TYPES.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
              {others.map((entry) => (
                <option key={entry.name} value={`relation:${entry.name}`}>Link to {entry.label ?? entry.name}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={addField} disabled={!label.trim()} className={BUTTON}>
            Add field
          </button>
        </div>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {source.name === INQUIRY_MODEL ? 'Messages from the contact form arrive here, so its fields are fixed.' : ''}
        </p>
      )}
    </div>
  );
}

/** Moves records between the site and spreadsheet programs. */
function RecordFiles({
  model,
  resolved,
  rows,
  records,
  canImport,
  onImport,
  onNotice,
}: {
  model: ResolvedModel;
  resolved: ResolvedModel[];
  rows: SampleRecord[];
  records: Records;
  canImport: boolean;
  onImport: (rows: SampleRecord[]) => void;
  onNotice: (notice: string) => void;
}) {
  const parentOf = (field: ResolvedField) => resolved.find((entry) => entry.name === field.relation);

  async function importFile(file: File) {
    if (file.size > 1_000_000) {
      onNotice('This file is larger than 1 MB. Split it into smaller files.');
      return;
    }
    const [header = [], ...lines] = parseCsv(await file.text());
    const clean = (text: string) => text.toLowerCase().replace(/[\s_-]+/g, '');
    const columns = model.fields.flatMap((field) => {
      const index = header.findIndex((title) => [clean(field.name), clean(field.label)].includes(clean(title)));
      return index < 0 ? [] : [{ field, index }];
    });
    if (columns.length === 0) {
      onNotice(`No column matches this table. The first line needs names such as: ${model.fields.slice(0, 4).map((field) => field.label).join(', ')}.`);
      return;
    }

    const imported = lines.map((line): SampleRecord => {
      const record: SampleRecord = { id: `${model.key}-${crypto.randomUUID().slice(0, 8)}` };
      for (const { field, index } of columns) {
        const text = line[index] ?? '';
        const parent = parentOf(field);
        if (field.type === 'relation') {
          record[field.name] =
            (parent && records[parent.name]?.find((entry) => getTitle(entry, parent).toLowerCase() === text.toLowerCase())?.id) ?? null;
        } else if (field.type === 'boolean') {
          record[field.name] = /^(true|yes|1|نعم|اه|أيوه)$/i.test(text);
        } else if (field.type === 'number') {
          const number = Number(text.replace(/[^\d.-]/g, ''));
          record[field.name] = text && Number.isFinite(number) ? number : null;
        } else {
          record[field.name] = text || null;
        }
      }
      return record;
    });
    const room = MAX_CLIENT_RECORDS - rows.length;
    onImport(imported);
    onNotice(
      imported.length > room
        ? `Added ${Math.max(0, room)} of ${imported.length} records, because a table holds up to ${MAX_CLIENT_RECORDS} here. Save to keep them.`
        : `Added ${imported.length} records. Save to keep them.`
    );
  }

  function exportFile() {
    const lines = rows.map((row) =>
      model.fields.map((field) => {
        const parent = parentOf(field);
        const target = parent && records[parent.name]?.find((entry) => entry.id === row[field.name]);
        return parent ? target && getTitle(target, parent) : row[field.name];
      })
    );
    const url = URL.createObjectURL(new Blob([toCsv([model.fields.map((field) => field.label), ...lines])], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${model.slug}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      {canImport ? (
        <label className={`${BUTTON} cursor-pointer focus-within:ring-2 focus-within:ring-[color:var(--brand-accent)]`}>
          Import CSV
          <input
            type="file"
            accept=".csv,text/csv,.tsv"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) {
                void importFile(file);
              }
            }}
          />
        </label>
      ) : null}
      <button type="button" onClick={exportFile} disabled={rows.length === 0} className={BUTTON}>
        Export CSV
      </button>
    </>
  );
}
