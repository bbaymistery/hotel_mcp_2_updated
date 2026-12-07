# 008 — Workflows API (validate, create, load, replace)

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/workflow-definition · design D3, D7 · tasks group 8
**Branch / worktree:** agent/mmo-008-workflows-api
**Wave:** 3 (parallel with 007, 011) · **Depends on:** 003, 005

## Goal
Save and load workflows as validated JSON.

## Scope
- Files: `server/src/services/workflows.service.ts`, `server/src/routes/workflows.router.ts`,
  `server/tests/api/workflows.test.ts`
- Endpoints: `POST /api/workflows/validate` (no DB), `POST /api/projects/:projectId/workflows`,
  `GET /api/workflows/:id`, `PUT /api/workflows/:id`.
- zod errors → `400 INVALID_INPUT`; graph errors → `422 INVALID_WORKFLOW` with `details.errors`.
- Out of scope: runs (009).

## Acceptance criteria (each one has a test)
- [ ] Given a valid graph, when saved and loaded, then the loaded graph equals the saved one → `server/tests/api/workflows.test.ts`
- [ ] Given a graph with a cycle, when saved, then `422 INVALID_WORKFLOW` with a `CYCLE` error and no row is stored → `server/tests/api/workflows.test.ts`
- [ ] Given a graph with an unconnected node, when `POST /api/workflows/validate`, then `200 { valid: false }` with `UNREACHABLE` → `server/tests/api/workflows.test.ts`
- [ ] Given an unknown workflow id, when loaded, then `404 NOT_FOUND` → `server/tests/api/workflows.test.ts`
- [ ] Given a budget of 500000 cents, when saved, then `400 INVALID_INPUT` → `server/tests/api/workflows.test.ts`

## Verify
- `npx vitest run tests/api/workflows.test.ts` (in `server/`, needs `TEST_DATABASE_URL`)

## Follow-ups
