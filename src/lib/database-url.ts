const TRANSACTION_POOLER_PORT = '6543';
/** Connections one server may open. Requests beyond that wait for a free one instead of failing. */
const CONNECTION_LIMIT = '5';
const POOL_TIMEOUT_SECONDS = '30';

/**
 * Supabase's session pooler (port 5432) allows 15 connections across all servers, so a burst of visitors
 * is refused. Its transaction pooler has the same address and login on port 6543 and shares every
 * connection between many clients. Migrations keep using DATABASE_URL as it is.
 */
export function getRuntimeDatabaseUrl(databaseUrl: string | undefined) {
  let url: URL;
  try {
    url = new URL(databaseUrl ?? '');
  } catch {
    return databaseUrl;
  }
  if (!url.hostname.endsWith('.pooler.supabase.com')) {
    return databaseUrl;
  }

  url.port = TRANSACTION_POOLER_PORT;
  url.searchParams.set('pgbouncer', 'true');
  for (const [name, value] of [['connection_limit', CONNECTION_LIMIT], ['pool_timeout', POOL_TIMEOUT_SECONDS]]) {
    if (!url.searchParams.has(name)) {
      url.searchParams.set(name, value);
    }
  }
  return url.toString();
}
