// Type-check stub. Generated projects describe their own data models here.
export interface FieldMeta {
  name: string;
  label: string;
  type: 'string' | 'text' | 'number' | 'boolean' | 'date' | 'relation';
  required: boolean;
  /** Slug of the related collection. */
  relation?: string;
  options?: string[];
}

export interface ModelMeta {
  name: string;
  /** Prisma client accessor. */
  key: string;
  slug: string;
  label: string;
  titleField: string;
  fields: FieldMeta[];
}

export const models: ModelMeta[] = [];

export const workspaceNavigation: Array<{ href: string; label: string }> = [];
