import { describe, expect, it } from 'vitest';
import { getTestDatabaseUrl } from '../helpers/test-db-guard.js';

// Fake values only; no database is contacted.
const DEV_URL = 'postgresql://dev-user:dev-secret@localhost:5432/mmo_dev';
const TEST_URL = 'postgresql://test-user:test-secret@localhost:5432/mmo_test';

function errorMessage(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  throw new Error('expected the guard to throw');
}

describe('getTestDatabaseUrl', () => {
  it.each([
    ['missing', {}],
    ['empty', { TEST_DATABASE_URL: '' }],
    ['blank', { TEST_DATABASE_URL: '   ' }],
  ])('throws when TEST_DATABASE_URL is %s', (_label, env) => {
    expect(() => getTestDatabaseUrl({ ...env, DATABASE_URL: DEV_URL })).toThrow('TEST_DATABASE_URL is not set');
  });

  it('throws without printing the URL when TEST_DATABASE_URL equals DATABASE_URL', () => {
    const message = errorMessage(() => getTestDatabaseUrl({ TEST_DATABASE_URL: DEV_URL, DATABASE_URL: DEV_URL }));

    expect(message).toContain('must not point to the same database as DATABASE_URL');
    expect(message).not.toContain(DEV_URL);
    expect(message).not.toContain('dev-secret');
  });

  it.each([
    ['127.0.0.1 instead of localhost', 'postgresql://dev-user:dev-secret@127.0.0.1:5432/mmo_dev'],
    ['[::1] instead of localhost', 'postgresql://dev-user:dev-secret@[::1]:5432/mmo_dev'],
    ['default port left out', 'postgresql://dev-user:dev-secret@localhost/mmo_dev'],
    ['a query string', 'postgresql://dev-user:dev-secret@localhost:5432/mmo_dev?schema=public'],
    ['another user and password', 'postgresql://other:other-secret@localhost:5432/mmo_dev'],
    ['different case', 'postgresql://dev-user:dev-secret@LOCALHOST:5432/MMO_DEV'],
    ['no database name and the dev database name as user', 'postgresql://mmo_dev:dev-secret@localhost:5432'],
  ])('throws when TEST_DATABASE_URL is the dev database with %s', (_label, testUrl) => {
    const message = errorMessage(() => getTestDatabaseUrl({ TEST_DATABASE_URL: testUrl, DATABASE_URL: DEV_URL }));

    expect(message).toContain('must not point to the same database as DATABASE_URL');
    expect(message).not.toContain(testUrl);
    expect(message).not.toContain('secret');
  });

  it.each([
    ['not a URL', 'not-a-url-secret'],
    ['malformed %-encoding in the database name', 'postgresql://test-user:test-secret@localhost:5432/mmo_%zz'],
  ])('throws a clear error without printing the value when TEST_DATABASE_URL is %s', (_label, testUrl) => {
    const message = errorMessage(() => getTestDatabaseUrl({ TEST_DATABASE_URL: testUrl, DATABASE_URL: DEV_URL }));

    expect(message).toBe('TEST_DATABASE_URL is not a valid URL.');
  });

  it.each([
    ['database name', TEST_URL],
    ['default database (user name)', 'postgresql://test-user:test-secret@localhost:5432'],
    ['port', 'postgresql://dev-user:dev-secret@localhost:5433/mmo_dev'],
    ['host', 'postgresql://dev-user:dev-secret@db.test.internal:5432/mmo_dev'],
  ])('returns the test URL when only the %s differs from DATABASE_URL', (_label, testUrl) => {
    expect(getTestDatabaseUrl({ TEST_DATABASE_URL: testUrl, DATABASE_URL: DEV_URL })).toBe(testUrl);
  });

  it('returns the test URL when DATABASE_URL is not set', () => {
    expect(getTestDatabaseUrl({ TEST_DATABASE_URL: TEST_URL })).toBe(TEST_URL);
  });
});
