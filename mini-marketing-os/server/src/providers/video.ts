import { randomUUID } from 'node:crypto';
import { ProviderError } from './ads.js';

export interface StartVideoJobInput {
  prompt: string;
  callbackUrl: string;
}

export interface VideoProvider {
  startJob(input: StartVideoJobInput): Promise<{ providerJobId: string }>;
}

/** Body the provider POSTs to the callback URL (matches `POST /api/webhooks/video`). */
export type VideoCallbackBody =
  | { providerJobId: string; status: 'succeeded'; videoUrl: string }
  | { providerJobId: string; status: 'failed' };

/** The subset of `fetch` the fake needs; `globalThis.fetch` fits, tests pass a stub. */
export type CallbackFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string },
) => Promise<unknown>;

export interface FakeVideoProviderOptions {
  /** The first N `startJob` calls throw a ProviderError. */
  failTimes?: number;
  /** Result reported to the callback. Default `succeeded`. */
  result?: 'succeeded' | 'failed';
  /** Delay before the callback is POSTed. Default 2000 ms. */
  delayMs?: number;
  /** Injectable fetch so tests need no server. Default `globalThis.fetch`. */
  fetch?: CallbackFetch;
}

/**
 * Fake async video generator: `startJob` returns a job id at once, and after `delayMs` the result is
 * POSTed to `callbackUrl`, like a real provider's webhook.
 */
export class FakeVideoProvider implements VideoProvider {
  private failuresLeft: number;
  private readonly result: 'succeeded' | 'failed';
  private readonly delayMs: number;
  private readonly fetchFn: CallbackFetch;

  constructor(options: FakeVideoProviderOptions = {}) {
    this.failuresLeft = Math.max(0, options.failTimes ?? 0);
    this.result = options.result ?? 'succeeded';
    this.delayMs = Math.max(0, options.delayMs ?? 2000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  async startJob(input: StartVideoJobInput): Promise<{ providerJobId: string }> {
    if (this.failuresLeft > 0) {
      this.failuresLeft--;
      throw new ProviderError('Fake video provider: simulated startJob failure');
    }

    const providerJobId = `fake_vid_${randomUUID()}`;
    const body: VideoCallbackBody =
      this.result === 'succeeded'
        ? { providerJobId, status: 'succeeded', videoUrl: `https://videos.fake.local/${providerJobId}.mp4` }
        : { providerJobId, status: 'failed' };

    const timer = setTimeout(() => {
      void this.deliver(input.callbackUrl, body);
    }, this.delayMs);
    // A pending fake callback must not keep the process alive.
    timer.unref();

    return { providerJobId };
  }

  private async deliver(callbackUrl: string, body: VideoCallbackBody): Promise<void> {
    try {
      const response = await this.fetchFn(callbackUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response instanceof Response && !response.ok) {
        // Status code only: no URL, no response body.
        console.error(`Fake video provider: callback rejected with status ${response.status}`);
      }
    } catch {
      // Like a real provider, a failed delivery is dropped; the server's video timeout covers it.
      console.error('Fake video provider: callback delivery failed');
    }
  }
}
