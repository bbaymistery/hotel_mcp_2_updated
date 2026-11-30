import { existsSync } from 'node:fs';
import { config } from 'dotenv';

// Safety lock: never fall back to the production database from .env
if (!existsSync('.env.test')) {
  throw new Error('.env.test is missing: tests must not run against the production database.');
}

// Load the test database URL and override the one from .env
config({ path: '.env.test', override: true });