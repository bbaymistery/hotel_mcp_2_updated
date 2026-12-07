# 010 — Video jobs + webhook (async, idempotent, timeout)

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/video-generation · design D6 · tasks group 10
**Branch / worktree:** agent/mmo-010-video-webhook
**Wave:** 5 (parallel with 012) · **Depends on:** 009

## Goal
The Video node waits for an async result that arrives through a webhook.

## Scope
- Files: `server/src/runs/video-handler.ts` (replace the stub), `server/src/routes/webhooks.router.ts`,
  `server/tests/api/video-webhook.test.ts`
- Handler: insert `video_jobs` `QUEUED`, commit, then `startJob`; return `WAITING`; start timeout timer
  (`videoTimeoutMs`, configurable).
- `POST /api/webhooks/video`: zod body `{ providerJobId, status, videoUrl? }`; unknown → 404; job
  already final → `200 { duplicate: true }` with no change; else update job (conditional update so two
  concurrent deliveries cannot both win) and `resumeNode`.
- Timeout → job + node `FAILED VIDEO_TIMEOUT`, run `FAILED`; a late webhook is a duplicate.
- Out of scope: webhook signature, polling fallback (follow-ups).

## Acceptance criteria (each one has a test)
- [ ] Given a run reaching Video, then job `QUEUED`, node `WAITING`, run `WAITING` → `server/tests/api/video-webhook.test.ts`
- [ ] Given `succeeded` webhook, then job `SUCCEEDED`, node `DONE` with `videoUrl`, next node runs → `server/tests/api/video-webhook.test.ts`
- [ ] Given the same webhook twice, then second is `200 { duplicate: true }` and the next node ran once → `server/tests/api/video-webhook.test.ts`
- [ ] Given `failed` webhook, then node `FAILED VIDEO_FAILED` and run `FAILED` → `server/tests/api/video-webhook.test.ts`
- [ ] Given a body without `providerJobId`, then `400 INVALID_INPUT` and no change → `server/tests/api/video-webhook.test.ts`
- [ ] Given `videoTimeoutMs: 50` and no webhook, then node `FAILED VIDEO_TIMEOUT`; a later webhook → `duplicate: true` → `server/tests/api/video-webhook.test.ts`

## Verify
- `npx vitest run tests/api/video-webhook.test.ts` (in `server/`, needs `TEST_DATABASE_URL`)

## Follow-ups
- Webhook signature (shared secret / HMAC) before exposing a public URL.
- Polling fallback for providers without webhooks.
