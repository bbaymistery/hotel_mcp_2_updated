// Only DB tests import this file. Unit tests must run without a database
// (exception: tests/unit/test-db.test.ts checks the wiring and never sends a query).
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadEnvFileIfExists } from '../../src/config.js';
import { lockPrisma, setPrisma } from '../../src/db/prisma.js';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { getTestDatabaseUrl } from './test-db-guard.js';

export { getTestDatabaseUrl };

let testClient: PrismaClient | undefined;

/**
 * Prisma client for the test database (created on first use, after the guard passes).
 * Loads server/.env first (written by the user), so the guard sees both TEST_DATABASE_URL and
 * DATABASE_URL. Variables already set in the shell win over the file.
 * Also installs the client as the app's singleton (setPrisma), so routes and services called by
 * API tests use the test database, never DATABASE_URL. Call it before the first request.
 */
export function getTestPrisma(): PrismaClient {
  if (testClient) return testClient;
  loadEnvFileIfExists(resolve(import.meta.dirname, '..', '..', '.env'));
  testClient = new PrismaClient({ adapter: new PrismaPg({ connectionString: getTestDatabaseUrl() }) });
  setPrisma(testClient);
  return testClient;
}

/** Deletes all rows, children before parents (foreign keys are onDelete: Restrict). */
export async function resetDb(): Promise<void> {
  const db = getTestPrisma();
  await db.$transaction([
    db.videoJob.deleteMany(),
    db.campaign.deleteMany(),
    db.nodeRun.deleteMany(),
    db.workflowRun.deleteMany(),
    db.workflow.deleteMany(),
    db.metric.deleteMany(),
    db.variant.deleteMany(),
    db.experiment.deleteMany(),
    db.project.deleteMany(),
  ]);
}

/**
 * Closes the test client and locks the app's singleton: until getTestPrisma() runs again,
 * getPrisma() throws instead of falling back to DATABASE_URL (loaded from server/.env).
 */
export async function disconnectTestDb(): Promise<void> {
  if (!testClient) return;
  const current = testClient;
  testClient = undefined;
  await lockPrisma();
  await current.$disconnect();
}
