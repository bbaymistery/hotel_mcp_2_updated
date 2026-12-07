import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getPrisma } from '../../src/db/prisma.js';
import { disconnectTestDb, getTestPrisma } from '../helpers/test-db.js';

// Checks the wiring between the test helper and the app singleton. Creating a client does not
// connect and no query is sent, so no database is needed. Variables set here win over server/.env.
const DEV_URL = 'postgresql://dev-user:dev-secret@localhost:5432/mmo_dev';
const TEST_URL = 'postgresql://test-user:test-secret@localhost:5432/mmo_test';

describe('test-db helper wiring', () => {
  let saved: { DATABASE_URL: string | undefined; TEST_DATABASE_URL: string | undefined };

  function restore(name: 'DATABASE_URL' | 'TEST_DATABASE_URL'): void {
    const value = saved[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }

  beforeEach(() => {
    saved = { DATABASE_URL: process.env.DATABASE_URL, TEST_DATABASE_URL: process.env.TEST_DATABASE_URL };
    process.env.DATABASE_URL = DEV_URL;
    process.env.TEST_DATABASE_URL = TEST_URL;
  });

  afterEach(async () => {
    await disconnectTestDb();
    restore('DATABASE_URL');
    restore('TEST_DATABASE_URL');
  });

  it('getTestPrisma installs the test client as the app singleton', () => {
    const testClient = getTestPrisma();

    expect(getPrisma()).toBe(testClient);
    expect(getTestPrisma()).toBe(testClient);
  });

  it('after disconnectTestDb, getPrisma throws instead of falling back to DATABASE_URL', async () => {
    getTestPrisma();

    await disconnectTestDb();

    expect(() => getPrisma()).toThrow('Prisma client is locked');
  });

  it('getTestPrisma after disconnectTestDb installs a new test client', async () => {
    const first = getTestPrisma();
    await disconnectTestDb();

    const second = getTestPrisma();

    expect(second).not.toBe(first);
    expect(getPrisma()).toBe(second);
  });

  it('refuses before creating any client when TEST_DATABASE_URL points to the dev database', () => {
    process.env.TEST_DATABASE_URL = DEV_URL;

    expect(() => getTestPrisma()).toThrow('must not point to the same database as DATABASE_URL');
  });
});
