import { z } from 'zod';

/** Largest value a Postgres INT column holds; bigger numbers are rejected as input, not as a DB error. */
const PG_INT_MAX = 2_147_483_647;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a `YYYY-MM-DD` calendar day into a Date at 00:00 UTC.
 * Built with Date.UTC so the server's timezone can never shift the stored day.
 * Returns null for a bad format or a day that does not exist (e.g. 2026-02-30).
 */
export function parseUtcDate(value: string): Date | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date : null;
}

/** Formats a DB date (stored as 00:00 UTC) back to `YYYY-MM-DD`. */
export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const uuid = z.uuid();
const name = z.string().trim().min(1).max(200);
const count = z.number().int().min(0).max(PG_INT_MAX);
/** Money: integer cents, never floats. */
const cents = z.number().int().min(0).max(PG_INT_MAX);

export const idParamsSchema = z.object({ id: uuid });
export const projectIdParamsSchema = z.object({ projectId: uuid });

export const metricsParamsSchema = z.object({
  id: uuid,
  date: z.string().transform((value, ctx) => {
    const date = parseUtcDate(value);
    if (!date) {
      ctx.addIssue({ code: 'custom', message: 'Expected a valid date in YYYY-MM-DD format' });
      return z.NEVER;
    }
    return date;
  }),
});

export const createProjectSchema = z.object({ name });

export const createExperimentSchema = z.object({
  name,
  hypothesis: z.string().trim().min(1).max(2000),
  primary_metric: z.enum(['CPA', 'CTR', 'ROAS']),
});

export const createVariantSchema = z.object({
  key: z.string().trim().min(1).max(32),
  name,
  // Blank or missing description is stored as null, never as "".
  description: z
    .string()
    .trim()
    .max(2000)
    .nullish()
    .transform((value) => (value ? value : null)),
});

export const metricsBodySchema = z.object({
  impressions: count,
  clicks: count,
  conversions: count,
  spend_cents: cents,
  revenue_cents: cents,
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type CreateExperimentInput = z.infer<typeof createExperimentSchema>;
export type CreateVariantInput = z.infer<typeof createVariantSchema>;
export type MetricsInput = z.infer<typeof metricsBodySchema>;
