/**
 * Computed marketing metrics (pure, no DB).
 *
 * Rules: sum raw numbers first, then divide (never average daily ratios).
 * A ratio whose denominator is 0 is `null`. Money is integer cents.
 */

/** Raw numbers for one variant / campaign, either one day or summed totals. */
export interface RawMetrics {
  impressions: number;
  clicks: number;
  conversions: number;
  spendCents: number;
  revenueCents: number;
}

export interface ComputedMetrics {
  /** clicks / impressions (0..1). */
  ctr: number | null;
  /** spend / clicks, rounded to integer cents. */
  cpcCents: number | null;
  /** conversions / clicks. */
  cr: number | null;
  /** spend / conversions, rounded to integer cents. */
  cpaCents: number | null;
  /** revenue / spend. */
  roas: number | null;
}

export function sumRaw(rows: readonly RawMetrics[]): RawMetrics {
  const totals: RawMetrics = { impressions: 0, clicks: 0, conversions: 0, spendCents: 0, revenueCents: 0 };
  for (const row of rows) {
    totals.impressions += row.impressions;
    totals.clicks += row.clicks;
    totals.conversions += row.conversions;
    totals.spendCents += row.spendCents;
    totals.revenueCents += row.revenueCents;
  }
  return totals;
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

function centsRatio(numeratorCents: number, denominator: number): number | null {
  const value = ratio(numeratorCents, denominator);
  return value === null ? null : Math.round(value);
}

export function computeMetrics(totals: RawMetrics): ComputedMetrics {
  return {
    ctr: ratio(totals.clicks, totals.impressions),
    cpcCents: centsRatio(totals.spendCents, totals.clicks),
    cr: ratio(totals.conversions, totals.clicks),
    cpaCents: centsRatio(totals.spendCents, totals.conversions),
    roas: ratio(totals.revenueCents, totals.spendCents),
  };
}
