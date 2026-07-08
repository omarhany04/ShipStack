import { site } from '@/content/site';
import type { FieldMeta } from '@/lib/models';

export type Row = Record<string, unknown> & { id: string };

export function formatValue(field: FieldMeta | undefined, value: unknown) {
  if (value === null || value === undefined || value === '') {
    return '–';
  }
  if (field?.type === 'boolean') {
    return value ? site.labels.workspace.yes : site.labels.workspace.no;
  }
  if (field?.type === 'date') {
    const date = new Date(String(value));
    return Number.isNaN(date.getTime())
      ? String(value)
      : date.toLocaleDateString(site.language, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  if (typeof value === 'number') {
    return value.toLocaleString(site.language);
  }
  return String(value);
}

export async function readJson<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error ?? site.labels.workspace.loadFailed);
  }
  return payload as T;
}

export interface CollectionPage {
  items: Row[];
  total: number;
  page: number;
  pageSize: number;
}
