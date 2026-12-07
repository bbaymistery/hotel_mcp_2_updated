import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';
import { loadEnvFileIfExists } from './src/config.js';

// server/.env is written by the user (DATABASE_URL). Loaded only if it exists, so
// `prisma validate` / `prisma generate` work without a database.
loadEnvFileIfExists(resolve(import.meta.dirname, '.env'));

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
