import { NextResponse, type NextRequest } from 'next/server';
import { models, type FieldMeta, type ModelMeta } from '@/lib/models';
import prisma from '@/lib/prisma';

type Row = Record<string, unknown>;

interface Delegate {
  findMany(args: object): Promise<Row[]>;
  findUnique(args: object): Promise<Row | null>;
  count(args: object): Promise<number>;
  create(args: object): Promise<Row>;
  update(args: object): Promise<Row>;
  delete(args: object): Promise<Row>;
}

interface RecordContext {
  params: { id: string };
}

const MAX_TEXT_LENGTH = 5000;
const MAX_PAGE_SIZE = 100;

class InputError extends Error {}

function getModel(name: string): ModelMeta {
  const model = models.find((entry) => entry.name === name);
  if (!model) {
    throw new Error(`Unknown model: ${name}`);
  }
  return model;
}

function getDelegate(model: ModelMeta) {
  return (prisma as unknown as Record<string, Delegate>)[model.key];
}

function parseValue(field: FieldMeta, value: unknown) {
  const isEmpty = value === undefined || value === null || value === '';
  if (isEmpty) {
    if (field.required && field.type !== 'boolean') {
      throw new InputError(`${field.label} is required.`);
    }
    return field.type === 'boolean' ? false : null;
  }

  switch (field.type) {
    case 'number': {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        throw new InputError(`${field.label} must be a number.`);
      }
      return parsed;
    }
    case 'boolean':
      return value === true || value === 'true';
    case 'date': {
      const parsed = new Date(String(value));
      if (Number.isNaN(parsed.getTime())) {
        throw new InputError(`${field.label} must be a valid date.`);
      }
      return parsed;
    }
    default: {
      const text = String(value).trim();
      if (text.length > MAX_TEXT_LENGTH) {
        throw new InputError(`${field.label} is too long.`);
      }
      return text;
    }
  }
}

async function readInput(request: NextRequest, model: ModelMeta, partial: boolean) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new InputError('Send a JSON object.');
  }

  const input = body as Row;
  return Object.fromEntries(
    model.fields
      .filter((field) => !partial || field.name in input)
      .map((field) => [field.name, parseValue(field, input[field.name])])
  );
}

function fail(error: unknown) {
  if (error instanceof InputError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const code = (error as { code?: string } | null)?.code;
  if (code === 'P2025') {
    return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
  }
  if (code === 'P2002') {
    return NextResponse.json({ error: 'A record with this value already exists.' }, { status: 409 });
  }
  if (code === 'P2003' || code === 'P2014') {
    return NextResponse.json({ error: 'This record is linked to other records.' }, { status: 409 });
  }

  console.error(error);
  return NextResponse.json({ error: 'The request could not be completed.' }, { status: 500 });
}

export function collectionHandlers(name: string) {
  const model = getModel(name);

  async function GET(request: NextRequest) {
    try {
      const params = request.nextUrl.searchParams;
      const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
      const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(Number(params.get('pageSize'))) || 20));
      const search = params.get('search')?.trim();
      const textFields = model.fields.filter((field) => field.type === 'string' || field.type === 'text');
      const where = search
        ? { OR: textFields.map((field) => ({ [field.name]: { contains: search, mode: 'insensitive' } })) }
        : {};

      const delegate = getDelegate(model);
      const [items, total] = await Promise.all([
        delegate.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        delegate.count({ where }),
      ]);

      return NextResponse.json({ items, total, page, pageSize });
    } catch (error) {
      return fail(error);
    }
  }

  async function POST(request: NextRequest) {
    try {
      const data = await readInput(request, model, false);
      return NextResponse.json(await getDelegate(model).create({ data }), { status: 201 });
    } catch (error) {
      return fail(error);
    }
  }

  return { GET, POST };
}

export function recordHandlers(name: string) {
  const model = getModel(name);

  async function GET(_request: NextRequest, { params }: RecordContext) {
    try {
      const item = await getDelegate(model).findUnique({ where: { id: params.id } });
      return item
        ? NextResponse.json(item)
        : NextResponse.json({ error: 'Record not found.' }, { status: 404 });
    } catch (error) {
      return fail(error);
    }
  }

  async function PATCH(request: NextRequest, { params }: RecordContext) {
    try {
      const data = await readInput(request, model, true);
      return NextResponse.json(await getDelegate(model).update({ where: { id: params.id }, data }));
    } catch (error) {
      return fail(error);
    }
  }

  async function DELETE(_request: NextRequest, { params }: RecordContext) {
    try {
      await getDelegate(model).delete({ where: { id: params.id } });
      return new NextResponse(null, { status: 204 });
    } catch (error) {
      return fail(error);
    }
  }

  return { GET, PATCH, PUT: PATCH, DELETE };
}
