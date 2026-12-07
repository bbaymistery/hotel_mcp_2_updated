// No imports on purpose: unit tests import this file and must run without Prisma or a database.

type Env = Record<string, string | undefined>;

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const DEFAULT_PG_PORT = '5432';

/** host:port/database, normalized so different spellings of the same database compare equal. */
function databaseKey(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const normalizedHost = LOOPBACK_HOSTS.has(host) ? 'localhost' : host;
  const port = url.port || DEFAULT_PG_PORT;
  let database: string;
  try {
    // Postgres connects to the database named after the user when the URL names none.
    database = decodeURIComponent(url.pathname.replace(/^\/+/, '')) || decodeURIComponent(url.username);
  } catch {
    return null; // malformed %-encoding (URIError)
  }
  return `${normalizedHost}:${port}/${database.toLowerCase()}`;
}

/**
 * Returns TEST_DATABASE_URL, or throws if it is missing, not a URL, or points to the same database
 * as DATABASE_URL (same host, port and database name, ignoring user, password and query string).
 * Error messages never contain either URL.
 */
export function getTestDatabaseUrl(env: Env = process.env): string {
  const testUrl = env.TEST_DATABASE_URL?.trim();
  if (!testUrl) {
    throw new Error('TEST_DATABASE_URL is not set. DB tests need a separate test database.');
  }
  const testKey = databaseKey(testUrl);
  if (!testKey) {
    throw new Error('TEST_DATABASE_URL is not a valid URL.');
  }

  const devUrl = env.DATABASE_URL?.trim();
  if (devUrl) {
    const devKey = databaseKey(devUrl);
    const sameDatabase = devKey ? devKey === testKey : devUrl === testUrl;
    if (sameDatabase) {
      throw new Error(
        'TEST_DATABASE_URL must not point to the same database as DATABASE_URL. Refusing to run DB tests on the dev database.',
      );
    }
  }
  return testUrl;
}
