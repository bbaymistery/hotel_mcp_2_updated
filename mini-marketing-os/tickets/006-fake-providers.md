# 006 — Fake ads and video providers

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/ad-campaigns, video-generation · design D5, D6 · tasks group 6
**Branch / worktree:** agent/mmo-006-fake-providers
**Wave:** 2 (parallel with 003, 004, 005) · **Depends on:** 001

## Goal
Interfaces for external systems plus fake implementations, so real APIs can be plugged in later.

## Scope
- Files: `server/src/providers/ads.ts`, `server/src/providers/video.ts`, `server/tests/unit/providers.test.ts`
- `AdsProvider` + `FakeAdsProvider`: `createCampaign` returns an id; `getDailyMetrics(id, days)` returns
  deterministic raw rows (seeded by campaign id); option `failTimes: n` → first n calls throw.
- `VideoProvider` + `FakeVideoProvider`: `startJob({ prompt, callbackUrl })` returns `providerJobId`;
  after `delayMs` it POSTs the result to `callbackUrl` (injectable `fetch` so tests do not need a server);
  options `failTimes`, `result: 'succeeded' | 'failed'`, `delayMs`.
- No real network calls in tests. No secrets.
- Out of scope: PAUSED / budget cap (enforced by the handler in 009), webhook endpoint (010).

## Acceptance criteria (each one has a test)
- [ ] Given the same campaign id, when `getDailyMetrics` is called twice, then the rows are equal → `server/tests/unit/providers.test.ts`
- [ ] Given `failTimes: 2`, when `createCampaign` is called 3 times, then the first 2 throw and the 3rd succeeds → `server/tests/unit/providers.test.ts`
- [ ] Given a fake fetch and `delayMs: 0`, when `startJob` is called, then the callback is POSTed once with `{ providerJobId, status: "succeeded", videoUrl }` → `server/tests/unit/providers.test.ts`
- [ ] Given all raw metric values, then they are non-negative integers → `server/tests/unit/providers.test.ts`

## Verify
- `npx vitest run tests/unit/providers.test.ts` (in `server/`)

## Follow-ups
