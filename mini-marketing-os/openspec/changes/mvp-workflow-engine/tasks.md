# Tasks

Each group = one ticket in `tickets/`. Waves (parallel groups) are listed in `tickets/README.md`.

## 1. Server scaffold (ticket 001)

- [x] 1.1 Create `server/package.json` with ALL server dependencies (express, zod, prisma + client, vitest, supertest, tsx, typescript) and scripts `dev`, `typecheck`, `build`, `test`; verify `npm run typecheck --prefix server` passes
- [x] 1.2 Create `src/app.ts` with every router pre-registered from empty router files, `src/errors.ts` (AppError, all error codes, error handler), `src/server.ts`; verify `tests/api/health.test.ts` (GET /health → 200, unknown route → 404 JSON, thrown error → 500 without stack)

## 2. Web scaffold (ticket 002)

- [x] 2.1 Scaffold `web/` (Vite react-ts) with `@xyflow/react`, `/api` proxy to 3001, scripts `typecheck`, `lint`, `build`; verify all three pass

## 3. Database schema (ticket 003)

- [x] 3.1 Write the full Prisma schema (all tables of design D2) and `src/db/prisma.ts`; create the `init` migration with `--create-only`; verify `npx prisma validate` passes
- [x] 3.2 Add `tests/helpers/test-db.ts` (guard + Prisma client for DB tests only); verify `tests/unit/test-db-guard.test.ts` (missing / equal URL → refuses, no URL printed)

## 4. Computed metrics (ticket 004)

- [x] 4.1 Implement `src/domain/metrics.ts` (sum raw rows, CTR/CPC/CR/CPA/ROAS, zero → null, integer cents); verify `tests/unit/metrics.test.ts`

## 5. Workflow schema and graph rules (ticket 005)

- [x] 5.1 Implement `src/workflow/workflow.schema.ts` (zod, design D3); verify `tests/unit/workflow-schema.test.ts`
- [x] 5.2 Implement `src/workflow/validate-graph.ts` (all graph error codes); verify `tests/unit/validate-graph.test.ts`

## 6. Fake providers (ticket 006)

- [x] 6.1 Implement `src/providers/ads.ts` and `src/providers/video.ts` (interfaces + deterministic fakes + "fail N times" option); verify `tests/unit/providers.test.ts`

## 7. Experiments API (ticket 007)

- [x] 7.1 Implement projects / experiments / variants / metrics upsert / report in `experiments.service.ts` + `experiments.router.ts`; verify `tests/api/experiments.test.ts`

## 8. Workflows API (ticket 008)

- [x] 8.1 Implement validate / create / load / replace in `workflows.service.ts` + `workflows.router.ts`; verify `tests/api/workflows.test.ts`

## 9. Run engine (ticket 009)

- [ ] 9.1 Implement `runs/run-engine.ts` (create run + snapshot, topological execution, statuses, retries, skip, `resumeNode`, restart cleanup) and `runs/handlers.ts` (start, audience, campaign, condition; video stub); verify `tests/unit/run-engine.test.ts`
- [ ] 9.2 Implement `runs.router.ts` (POST runs, GET run); verify `tests/api/runs.test.ts`

## 10. Video jobs and webhook (ticket 010)

- [ ] 10.1 Implement `runs/video-handler.ts` and `webhooks.router.ts` (validation, idempotency, resume, timeout); verify `tests/api/video-webhook.test.ts`

## 11. Web editor (ticket 011)

- [x] 11.1 Copy the 5 node components from `rf-playground`, toolbar, save / load / validate through `web/src/api.ts`, show server errors; verify `typecheck`, `lint`, `build` and the manual check in the ticket

## 12. Web run view (ticket 012)

- [ ] 12.1 Add Run button + polling + status colors (`web/src/RunStatus.tsx`); verify `typecheck`, `lint`, `build` and the manual check in the ticket

## 13. Integration check

- [ ] 13.1 With both dev servers running, draw Start → Audience → Video → Campaign → Condition (yes/no), save, run, and see every node end `DONE` or `SKIPPED`; record the result in the PR description

## Workflow follow-up

- Fill the CLAUDE.md "Commands" table from design.md when ticket 001 is merged.
- After all tickets are merged: `openspec archive mvp-workflow-engine`.
