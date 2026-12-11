# 007 — Experiments API (projects, experiments, variants, metrics, report)

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/marketing-experiments · design D7 · tasks group 7
**Branch / worktree:** agent/mmo-007-experiments-api
**Wave:** 3 (parallel with 008, 011) · **Depends on:** 003, 004

## Goal
CRUD for the marketing data and a report with computed metrics.

## Scope
- Files: `server/src/services/experiments.service.ts`, `server/src/routes/experiments.router.ts`,
  `server/tests/api/experiments.test.ts` (zod schemas may live inside the router file or
  `server/src/schemas/experiments.schema.ts`)
- Endpoints (design D7): `POST/GET /api/projects`, `POST /api/projects/:projectId/experiments`,
  `GET /api/experiments/:id`, `POST /api/experiments/:id/variants`, `PUT /api/variants/:id/metrics/:date`,
  `GET /api/experiments/:id/report` (uses `src/domain/metrics.ts`).
- Every input validated with zod; dates `YYYY-MM-DD`; money integer cents ≥ 0.
- Out of scope: auth, pagination, report UI.

## Acceptance criteria (each one has a test)
- [x] Given a project, when an experiment and variants A and B are created, then `GET /api/experiments/:id` returns status `DRAFT` and both variants → `server/tests/api/experiments.test.ts`
- [x] Given variant A exists, when A is created again, then `409 CONFLICT` → `server/tests/api/experiments.test.ts`
- [x] Given an unknown project id, when creating an experiment, then `404 NOT_FOUND` → `server/tests/api/experiments.test.ts`
- [x] Given metrics written twice for the same day, then one row with the second values → `server/tests/api/experiments.test.ts`
- [x] Given `spend_cents: 12.5`, then `400 INVALID_INPUT` → `server/tests/api/experiments.test.ts`
- [x] Given two days (1000/1, 3000/3), when the report is read, then `cpa_cents: 1000`; with 0 conversions `cpa_cents: null` → `server/tests/api/experiments.test.ts`

## Verify
- `npx vitest run tests/api/experiments.test.ts` (in `server/`, needs `TEST_DATABASE_URL`)

## Follow-ups
- Parallel worktrees (e.g. 007 and 008) share one `TEST_DATABASE_URL`, so one run's `resetDb()` deletes
  the other's rows mid-test (FK violations, "Unable to start a transaction"). Give each worktree its own
  test database, or run DB tests one worktree at a time.
- The test DB is remote (pooled): measured ~300 ms per round trip, ~2.3 s to open a connection and
  ~3.5 s per `resetDb()`. That exceeds Prisma's transaction defaults (2 s maxWait, 5 s timeout) and
  Vitest's 5 s test timeout even with no other worktree running. Done in this branch at the user's request:
  `resetDb()` uses one `TRUNCATE ... RESTART IDENTITY CASCADE` (maxWait/timeout 15 s), and Vitest
  testTimeout/hookTimeout are 30 s. The shared-DB note above still applies.
