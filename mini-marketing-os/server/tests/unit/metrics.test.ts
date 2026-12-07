import { describe, expect, it } from 'vitest';
import { computeMetrics, sumRaw, type RawMetrics } from '../../src/domain/metrics.js';

function row(partial: Partial<RawMetrics>): RawMetrics {
  return { impressions: 0, clicks: 0, conversions: 0, spendCents: 0, revenueCents: 0, ...partial };
}

describe('sumRaw', () => {
  it('returns zero totals for no rows', () => {
    expect(sumRaw([])).toEqual(row({}));
  });

  it('sums every raw field', () => {
    const totals = sumRaw([
      row({ impressions: 100, clicks: 10, conversions: 1, spendCents: 1000, revenueCents: 2500 }),
      row({ impressions: 300, clicks: 30, conversions: 3, spendCents: 3000, revenueCents: 500 }),
    ]);
    expect(totals).toEqual({ impressions: 400, clicks: 40, conversions: 4, spendCents: 4000, revenueCents: 3000 });
  });
});

describe('computeMetrics', () => {
  it('computes CPA from summed numbers, not the average of daily CPAs', () => {
    const totals = sumRaw([row({ spendCents: 1000, conversions: 1 }), row({ spendCents: 3000, conversions: 3 })]);
    expect(totals.spendCents).toBe(4000);
    expect(totals.conversions).toBe(4);
    expect(computeMetrics(totals).cpaCents).toBe(1000);
  });

  it('does not average daily ratios when days differ', () => {
    // Day CPAs: 1000 and 100 → average 550; summed: 2000 / 11 ≈ 182.
    const totals = sumRaw([row({ spendCents: 1000, conversions: 1 }), row({ spendCents: 1000, conversions: 10 })]);
    expect(computeMetrics(totals).cpaCents).toBe(182);
  });

  it('returns null CPA and does not throw when there are 0 conversions', () => {
    const totals = row({ impressions: 1000, clicks: 50, spendCents: 5000 });
    expect(() => computeMetrics(totals)).not.toThrow();
    expect(computeMetrics(totals).cpaCents).toBeNull();
  });

  it('returns null for every ratio when impressions, clicks and spend are 0', () => {
    expect(computeMetrics(row({}))).toEqual({ ctr: null, cpcCents: null, cr: null, cpaCents: null, roas: null });
  });

  it('rounds CPA to integer cents', () => {
    const { cpaCents } = computeMetrics(row({ spendCents: 1000, conversions: 3 }));
    expect(cpaCents).toBe(333);
    expect(Number.isInteger(cpaCents)).toBe(true);
  });

  it('rounds half a cent up', () => {
    // 1000 / 400 = 2.5 cents
    expect(computeMetrics(row({ spendCents: 1000, conversions: 400 })).cpaCents).toBe(3);
  });

  it('computes CTR, CPC, CR and ROAS from totals', () => {
    const metrics = computeMetrics(
      row({ impressions: 1000, clicks: 30, conversions: 3, spendCents: 1000, revenueCents: 2500 }),
    );
    expect(metrics.ctr).toBeCloseTo(0.03);
    expect(metrics.cpcCents).toBe(33);
    expect(metrics.cr).toBeCloseTo(0.1);
    expect(metrics.roas).toBeCloseTo(2.5);
  });
});
