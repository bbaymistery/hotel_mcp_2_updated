# 009 — Run engine + runs API

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/workflow-runs, ad-campaigns · design D4, D5 · tasks group 9
**Branch / worktree:** agent/mmo-009-run-engine
**Wave:** 4 · **Depends on:** 004, 006, 008

## Goal
"Run" executes a saved workflow on the backend with a status per node.

## Scope
- Files: `server/src/runs/run-engine.ts`, `server/src/runs/handlers.ts`, `server/src/routes/runs.router.ts`,
  `server/src/runs/video-handler.ts` (stub only: returns `FAILED` `NOT_IMPLEMENTED`; filled by 010),
  tests `server/tests/unit/run-engine.test.ts`, `server/tests/api/runs.test.ts`
- Create run + snapshot + `PENDING` node_runs in one transaction; execute after commit (`setImmediate`);
  never call providers inside a transaction.
- Topological execution; statuses; retries (3 attempts, backoff configurable, 0 in tests); failure →
  run `FAILED`, remaining → `SKIPPED`; Condition branching with skip; `resumeNode(runId, nodeId, result)`
  for async nodes; `markInterruptedRuns()` on startup → `FAILED SERVER_RESTART`.
- Campaign handler: budget cap check before provider call (`BUDGET_CAP_EXCEEDED`), status forced
  `PAUSED`, write `campaigns` row, output `{ campaignId, totals, cpaCents }` via `src/domain/metrics.ts`.
- Providers injected (constructor / factory), so tests use fakes with `failTimes`.
- Endpoints: `POST /api/workflows/:id/runs` → `202 { runId }`; `GET /api/runs/:id`.
- Out of scope: video logic and webhook (010), logs page (README step 7).

## Acceptance criteria (each one has a test)
- [ ] Given Start → Audience → Campaign, when run, then all `DONE` in order and run `DONE` → `server/tests/unit/run-engine.test.ts`
- [ ] Given a run started, when the workflow is edited, then the run uses its snapshot → `server/tests/api/runs.test.ts`
- [ ] Given CPA 1500 and limit 2000, then `yes` child runs and `no` child `SKIPPED`; given CPA `null`, then `no` runs → `server/tests/unit/run-engine.test.ts`
- [ ] Given ads provider `failTimes: 2`, then campaign `DONE` with `attempt: 3`; given `failTimes: 3`, then node `FAILED`, run `FAILED`, later nodes `SKIPPED` → `server/tests/unit/run-engine.test.ts`
- [ ] Given a campaign budget 200000 in a stored snapshot, then node `FAILED BUDGET_CAP_EXCEEDED` and provider not called → `server/tests/unit/run-engine.test.ts`
- [ ] Given a created campaign, then its row status is `PAUSED` → `server/tests/unit/run-engine.test.ts`
- [ ] Given `POST /api/workflows/:id/runs`, then `202 { runId }`; unknown run id → `404` → `server/tests/api/runs.test.ts`
- [ ] Given a run left `RUNNING`, when `markInterruptedRuns()` runs, then it is `FAILED SERVER_RESTART` → `server/tests/unit/run-engine.test.ts`

## Verify
- `npx vitest run tests/unit/run-engine.test.ts tests/api/runs.test.ts` (in `server/`, needs `TEST_DATABASE_URL`)

## Follow-ups
- Production would need a durable job queue instead of in-process execution.
