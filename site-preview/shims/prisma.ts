type Row = Record<string, unknown>;

interface Query {
  where?: Row & { OR?: Array<Record<string, { contains: string }>> };
  skip?: number;
  take?: number;
  data?: Row;
}

const DAY = 24 * 60 * 60 * 1000;
const tables = new Map<string, Row[]>();

/** Fills the in-memory tables with the starter records of the site. */
export function resetRecords(samples: Record<string, Row[]>) {
  const now = Date.now();
  tables.clear();
  for (const [key, rows] of Object.entries(samples)) {
    tables.set(
      key,
      rows.map((row, index) => {
        const createdAt = new Date(now - index * DAY).toISOString();
        return { ...row, createdAt, updatedAt: createdAt };
      })
    );
  }
}

function findRow(rows: Row[], query: Query) {
  const index = rows.findIndex((row) => row.id === query.where?.id);
  if (index < 0) {
    throw Object.assign(new Error('Record not found.'), { code: 'P2025' });
  }
  return index;
}

function filterRows(rows: Row[], { where }: Query) {
  const terms = where?.OR;
  return terms
    ? rows.filter((row) =>
        terms.some((term) =>
          Object.entries(term).some(([name, { contains }]) =>
            String(row[name] ?? '').toLowerCase().includes(contains.toLowerCase())
          )
        )
      )
    : rows;
}

function createDelegate(key: string) {
  const rows = tables.get(key) ?? [];
  tables.set(key, rows);

  return {
    findMany: async (query: Query) => {
      const start = query.skip ?? 0;
      return filterRows(rows, query).slice(start, start + (query.take ?? rows.length));
    },
    findUnique: async (query: Query) => rows.find((row) => row.id === query.where?.id) ?? null,
    count: async (query: Query) => filterRows(rows, query).length,
    create: async (query: Query) => {
      const now = new Date().toISOString();
      const row = { id: crypto.randomUUID(), ...query.data, createdAt: now, updatedAt: now };
      rows.unshift(row);
      return row;
    },
    update: async (query: Query) => {
      const index = findRow(rows, query);
      rows[index] = { ...rows[index], ...query.data, updatedAt: new Date().toISOString() };
      return rows[index];
    },
    delete: async (query: Query) => rows.splice(findRow(rows, query), 1)[0],
  };
}

/** The part of the Prisma client that the data API uses, kept in memory. */
const prisma = new Proxy({}, { get: (_target, key) => createDelegate(String(key)) });

export default prisma;
