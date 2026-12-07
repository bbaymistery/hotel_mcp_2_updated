import { PrismaPg } from '@prisma/adapter-pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma, getPrisma, lockPrisma, setPrisma } from '../../src/db/prisma.js';
import { PrismaClient } from '../../src/generated/prisma/client.js';

// Creating a client does not connect; no query is sent, so no database is needed.
function unusedClient(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: 'postgresql://nobody@localhost:1/none' }) });
}

describe('app Prisma singleton', () => {
  let savedDatabaseUrl: string | undefined;

  beforeEach(() => {
    savedDatabaseUrl = process.env.DATABASE_URL;
  });

  afterEach(async () => {
    await disconnectPrisma();
    if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = savedDatabaseUrl;
  });

  it('throws a clear error without a URL when DATABASE_URL is not set', () => {
    delete process.env.DATABASE_URL;

    expect(() => getPrisma()).toThrow('DATABASE_URL is not set');
  });

  it('returns the client given to setPrisma instead of one built from DATABASE_URL', () => {
    process.env.DATABASE_URL = 'postgresql://dev-user:dev-secret@localhost:5432/mmo_dev';
    const testClient = unusedClient();

    setPrisma(testClient);

    expect(getPrisma()).toBe(testClient);
  });

  it('replaces a client that was already created from DATABASE_URL', () => {
    process.env.DATABASE_URL = 'postgresql://dev-user:dev-secret@localhost:5432/mmo_dev';
    const devClient = getPrisma();
    const testClient = unusedClient();

    setPrisma(testClient);

    expect(getPrisma()).toBe(testClient);
    expect(getPrisma()).not.toBe(devClient);
  });

  it('after lockPrisma, throws instead of building a client from DATABASE_URL until setPrisma is called', async () => {
    process.env.DATABASE_URL = 'postgresql://dev-user:dev-secret@localhost:5432/mmo_dev';
    setPrisma(unusedClient());

    await lockPrisma();

    expect(() => getPrisma()).toThrow('Prisma client is locked');
    const next = unusedClient();
    setPrisma(next);
    expect(getPrisma()).toBe(next);
  });
});
