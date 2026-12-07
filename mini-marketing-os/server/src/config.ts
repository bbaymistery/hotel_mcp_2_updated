import { existsSync } from 'node:fs';
import { z } from 'zod';

/**
 * Loads env vars from `path` with Node's built-in loader, only if the file exists
 * (process.loadEnvFile throws on a missing file). Returns whether a file was loaded.
 */
export function loadEnvFileIfExists(path: string): boolean {
  if (!existsSync(path)) return false;
  process.loadEnvFile(path);
  return true;
}

const portSchema = z.coerce.number().int().min(1).max(65535).default(3001);

/** Parses PORT; missing → 3001. Throws on anything that is not an integer 1–65535. */
export function parsePort(raw: string | undefined): number {
  const result = portSchema.safeParse(raw);
  if (!result.success) {
    throw new Error('Invalid PORT: expected an integer between 1 and 65535');
  }
  return result.data;
}
