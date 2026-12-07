import { randomUUID } from 'node:crypto';

export interface Audience {
  country: string;
  ageMin: number;
  ageMax: number;
}

export interface CreateCampaignInput {
  name: string;
  dailyBudgetCents: number;
  audience: Audience;
}

/** One day of raw numbers from the ad platform. Money in integer cents; no computed ratios. */
export interface RawDailyMetrics {
  /** 1-based day index since the campaign was created. */
  day: number;
  impressions: number;
  clicks: number;
  conversions: number;
  spendCents: number;
  revenueCents: number;
}

export interface AdsProvider {
  createCampaign(input: CreateCampaignInput): Promise<{ providerCampaignId: string }>;
  getDailyMetrics(providerCampaignId: string, days: number): Promise<RawDailyMetrics[]>;
}

/** Thrown by fake providers when a failure is simulated (`failTimes`). */
export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface FakeAdsProviderOptions {
  /** The first N calls (createCampaign or getDailyMetrics, counted together) throw a ProviderError. */
  failTimes?: number;
}

/** FNV-1a 32-bit hash: turns a string into a stable seed. */
export function hashSeed(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: small deterministic PRNG returning floats in [0, 1). */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

/**
 * Fake ad platform. Metrics are deterministic per campaign id (same id → same rows), so tests are
 * stable. It does not enforce PAUSED status or the budget cap: the campaign handler does that.
 */
export class FakeAdsProvider implements AdsProvider {
  private failuresLeft: number;

  constructor(options: FakeAdsProviderOptions = {}) {
    this.failuresLeft = Math.max(0, options.failTimes ?? 0);
  }

  private maybeFail(operation: string): void {
    if (this.failuresLeft > 0) {
      this.failuresLeft--;
      throw new ProviderError(`Fake ads provider: simulated ${operation} failure`);
    }
  }

  async createCampaign(_input: CreateCampaignInput): Promise<{ providerCampaignId: string }> {
    this.maybeFail('createCampaign');
    return { providerCampaignId: `fake_cmp_${randomUUID()}` };
  }

  async getDailyMetrics(providerCampaignId: string, days: number): Promise<RawDailyMetrics[]> {
    // Validate first, so an invalid call does not use up a simulated failure.
    if (!Number.isInteger(days) || days < 0) {
      throw new RangeError('days must be a non-negative integer');
    }
    this.maybeFail('getDailyMetrics');

    const random = createRandom(hashSeed(providerCampaignId));
    const rows: RawDailyMetrics[] = [];
    for (let day = 1; day <= days; day++) {
      const impressions = randomInt(random, 500, 5000);
      const clicks = Math.floor(impressions * randomInt(random, 5, 40) / 1000); // CTR 0.5%–4%
      const conversions = Math.floor(clicks * randomInt(random, 0, 15) / 100); // CR 0%–15%
      const spendCents = clicks * randomInt(random, 20, 150); // CPC $0.20–$1.50
      const revenueCents = conversions * randomInt(random, 1000, 6000);
      rows.push({ day, impressions, clicks, conversions, spendCents, revenueCents });
    }
    return rows;
  }
}
