import { describe, expect, it, vi } from 'vitest';
import { FakeAdsProvider, ProviderError } from '../../src/providers/ads.js';
import { FakeVideoProvider, type CallbackFetch } from '../../src/providers/video.js';

const campaignInput = {
  name: 'Test A',
  dailyBudgetCents: 5000,
  audience: { country: 'AZ', ageMin: 18, ageMax: 35 },
};

describe('FakeAdsProvider', () => {
  it('returns equal rows for the same campaign id', async () => {
    const provider = new FakeAdsProvider();
    const first = await provider.getDailyMetrics('cmp_1', 7);
    const second = await new FakeAdsProvider().getDailyMetrics('cmp_1', 7);
    expect(first).toHaveLength(7);
    expect(second).toEqual(first);
  });

  it('returns different rows for a different campaign id', async () => {
    const provider = new FakeAdsProvider();
    expect(await provider.getDailyMetrics('cmp_2', 7)).not.toEqual(await provider.getDailyMetrics('cmp_1', 7));
  });

  it('with failTimes: 2, the first 2 createCampaign calls throw and the 3rd succeeds', async () => {
    const provider = new FakeAdsProvider({ failTimes: 2 });
    await expect(provider.createCampaign(campaignInput)).rejects.toBeInstanceOf(ProviderError);
    await expect(provider.createCampaign(campaignInput)).rejects.toBeInstanceOf(ProviderError);
    const result = await provider.createCampaign(campaignInput);
    expect(result.providerCampaignId).toMatch(/^fake_cmp_/);
  });

  it('counts failTimes across createCampaign and getDailyMetrics together', async () => {
    const provider = new FakeAdsProvider({ failTimes: 2 });
    await expect(provider.createCampaign(campaignInput)).rejects.toBeInstanceOf(ProviderError);
    await expect(provider.getDailyMetrics('cmp_1', 7)).rejects.toBeInstanceOf(ProviderError);
    await expect(provider.createCampaign(campaignInput)).resolves.toBeDefined();
    await expect(provider.getDailyMetrics('cmp_1', 7)).resolves.toHaveLength(7);
  });

  it('does not use up a simulated failure on an invalid days value', async () => {
    const provider = new FakeAdsProvider({ failTimes: 1 });
    await expect(provider.getDailyMetrics('cmp_1', -1)).rejects.toBeInstanceOf(RangeError);
    await expect(provider.getDailyMetrics('cmp_1', 7)).rejects.toBeInstanceOf(ProviderError);
    await expect(provider.getDailyMetrics('cmp_1', 7)).resolves.toHaveLength(7);
  });

  it('returns a new campaign id per createCampaign call', async () => {
    const provider = new FakeAdsProvider();
    const a = await provider.createCampaign(campaignInput);
    const b = await provider.createCampaign(campaignInput);
    expect(a.providerCampaignId).not.toBe(b.providerCampaignId);
  });

  it('returns non-negative integer raw values with clicks ≤ impressions and conversions ≤ clicks', async () => {
    const provider = new FakeAdsProvider();
    for (const id of ['cmp_1', 'cmp_2', 'fake_cmp_abc', '']) {
      const rows = await provider.getDailyMetrics(id, 30);
      for (const row of rows) {
        for (const value of [row.impressions, row.clicks, row.conversions, row.spendCents, row.revenueCents]) {
          expect(Number.isInteger(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
        }
        expect(row.clicks).toBeLessThanOrEqual(row.impressions);
        expect(row.conversions).toBeLessThanOrEqual(row.clicks);
      }
    }
  });

  it('rejects a negative or non-integer days value', async () => {
    const provider = new FakeAdsProvider();
    await expect(provider.getDailyMetrics('cmp_1', -1)).rejects.toBeInstanceOf(RangeError);
    await expect(provider.getDailyMetrics('cmp_1', 1.5)).rejects.toBeInstanceOf(RangeError);
  });
});

function fakeFetch() {
  return vi.fn<CallbackFetch>(async () => ({ ok: true }));
}

describe('FakeVideoProvider', () => {
  it('with delayMs: 0, POSTs { providerJobId, status: "succeeded", videoUrl } once to the callback', async () => {
    const fetch = fakeFetch();
    const provider = new FakeVideoProvider({ fetch, delayMs: 0 });

    const { providerJobId } = await provider.startJob({
      prompt: '15s product demo',
      callbackUrl: 'http://localhost/api/webhooks/video',
    });

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost/api/webhooks/video');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body ?? '')).toEqual({
      providerJobId,
      status: 'succeeded',
      videoUrl: expect.stringContaining(providerJobId),
    });
    // No second delivery.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('with result: "failed", POSTs status failed without a videoUrl', async () => {
    const fetch = fakeFetch();
    const provider = new FakeVideoProvider({ fetch, delayMs: 0, result: 'failed' });
    const { providerJobId } = await provider.startJob({ prompt: 'x', callbackUrl: 'http://cb' });

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body ?? '')).toEqual({ providerJobId, status: 'failed' });
  });

  it('waits delayMs before POSTing', async () => {
    vi.useFakeTimers();
    try {
      const fetch = fakeFetch();
      const provider = new FakeVideoProvider({ fetch, delayMs: 1000 });
      await provider.startJob({ prompt: 'x', callbackUrl: 'http://cb' });

      await vi.advanceTimersByTimeAsync(999);
      expect(fetch).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('with failTimes: 1, the first startJob throws and does not POST; the 2nd succeeds', async () => {
    const fetch = fakeFetch();
    const provider = new FakeVideoProvider({ fetch, delayMs: 0, failTimes: 1 });

    await expect(provider.startJob({ prompt: 'x', callbackUrl: 'http://cb' })).rejects.toBeInstanceOf(ProviderError);
    const { providerJobId } = await provider.startJob({ prompt: 'x', callbackUrl: 'http://cb' });

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body ?? '')).toMatchObject({ providerJobId });
  });

  it('logs only the status code when the callback answers with a non-2xx response', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const fetch = vi.fn<CallbackFetch>(async () => new Response('{"error":"secret detail"}', { status: 400 }));
      const provider = new FakeVideoProvider({ fetch, delayMs: 0 });
      await provider.startJob({ prompt: 'x', callbackUrl: 'http://cb/hook' });

      await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
      const logged = String(spy.mock.calls[0]?.[0]);
      expect(logged).toContain('400');
      expect(logged).not.toContain('secret detail');
      expect(logged).not.toContain('http://cb/hook');
    } finally {
      spy.mockRestore();
    }
  });

  it('swallows a failed callback delivery without an unhandled rejection', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetch = vi.fn<CallbackFetch>(async () => {
      throw new Error('connection refused');
    });
    const provider = new FakeVideoProvider({ fetch, delayMs: 0 });
    await provider.startJob({ prompt: 'x', callbackUrl: 'http://cb' });

    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    spy.mockRestore();
  });
});
