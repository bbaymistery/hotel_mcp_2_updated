import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

let client: PrismaClient | undefined;
// Set by lockPrisma(): getPrisma() must not fall back to DATABASE_URL until setPrisma() is called.
let locked = false;

/**
 * Process-wide Prisma client (singleton), created on first use from DATABASE_URL.
 * Creating it lazily lets modules import this file without a database (e.g. in unit tests).
 * Never put the URL in an error message.
 */
export function getPrisma(): PrismaClient {
  if (client) return client;
  if (locked) {
    throw new Error('Prisma client is locked: call setPrisma() (in tests: getTestPrisma()) before using the database');
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  return client;
}

/**
 * Replaces the singleton, so app code (routes, services) uses this client from now on.
 * Tests only: tests/helpers/test-db.ts passes its guarded test-database client here, so API tests
 * never reach the database in DATABASE_URL.
 */
export function setPrisma(next: PrismaClient): void {
  client = next;
  locked = false;
}

/**
 * Tests only: closes the singleton and makes getPrisma() throw until setPrisma() is called again,
 * so code running after test teardown cannot quietly build a client from DATABASE_URL (dev DB).
 */
export async function lockPrisma(): Promise<void> {
  locked = true;
  await disconnectPrisma();
}

/** Closes the singleton client if it was created (server shutdown, tests). */
export async function disconnectPrisma(): Promise<void> {
  if (!client) return;
  const current = client;
  client = undefined;
  await current.$disconnect();
}
