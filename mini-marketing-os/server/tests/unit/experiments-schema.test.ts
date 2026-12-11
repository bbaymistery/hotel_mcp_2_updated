import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { formatUtcDate, metricsParamsSchema, parseUtcDate } from '../../src/schemas/experiments.schema.js';

// Run in a non-UTC zone so a local-midnight implementation (new Date(y, m - 1, d)) would shift the
// day and fail here, whatever timezone the machine running the tests uses.
const originalTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Asia/Baku'; // UTC+4
});
afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe('parseUtcDate', () => {
  it('runs in a non-UTC zone (guards this suite itself)', () => {
    expect(new Date(2026, 11, 1).toISOString()).not.toBe('2026-12-01T00:00:00.000Z');
  });

  it('returns 00:00 UTC of the given day, not local midnight', () => {
    expect(parseUtcDate('2026-12-01')?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('round-trips with formatUtcDate', () => {
    const date = parseUtcDate('2026-02-28');
    expect(date && formatUtcDate(date)).toBe('2026-02-28');
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-1', '01-12-2026', '2026-12-01T00:00:00Z', ''])(
    'returns null for %j',
    (value) => {
      expect(parseUtcDate(value)).toBeNull();
    },
  );
});

describe('metricsParamsSchema', () => {
  it('turns the :date param into a UTC date', () => {
    const parsed = metricsParamsSchema.parse({ id: '00000000-0000-4000-8000-000000000000', date: '2026-12-01' });
    expect(parsed.date.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});
