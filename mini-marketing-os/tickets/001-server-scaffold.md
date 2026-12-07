# 001 — Server scaffold (Express + TypeScript + Vitest)

**Type:** chore
**Spec:** openspec/changes/mvp-workflow-engine/ (design D1, D7, D8) · tasks group 1
**Branch / worktree:** agent/mmo-001-server-scaffold
**Wave:** 1 (parallel with 002) · **Depends on:** —

## Goal
Create the `server/` package so every later server ticket only fills its own files. Install ALL server
dependencies now (design D8) so no later ticket edits `package.json`.

## Scope
- Files: `server/package.json`, `server/tsconfig.json`, `server/vitest.config.ts`, `server/src/app.ts`,
  `server/src/server.ts`, `server/src/errors.ts`, empty routers `server/src/routes/{experiments,workflows,runs,webhooks}.router.ts`
- Dependencies: express, zod, prisma + @prisma/client (current versions; check docs), typescript, tsx,
  vitest, supertest + types. Scripts: `dev`, `typecheck`, `build`, `test` (names matter: the Stop hook uses them).
- `errors.ts`: `AppError(code, status, message, details?)`, codes `INVALID_INPUT` 400, `NOT_FOUND` 404,
  `CONFLICT` 409, `INVALID_WORKFLOW` 422, `INTERNAL` 500; error handler maps `ZodError` → 400 and unknown
  errors → 500 with a generic message.
- Out of scope: Prisma schema (003), any business logic, `.env` (user writes it).

## Acceptance criteria (each one has a test)
- [x] Given the app, when `GET /health`, then `200 { ok: true }` → `server/tests/api/health.test.ts`
- [x] Given an unknown route, when requested, then `404` with body `{ error: { code: "NOT_FOUND" } }` → `server/tests/api/health.test.ts`
- [x] Given a route that throws a plain `Error("secret detail")`, when requested, then `500 { error: { code: "INTERNAL" } }` and the body contains neither the message nor a stack → `server/tests/api/health.test.ts`

## Verify
- `npm run typecheck --prefix server`
- `npm run build --prefix server`
- `npm test --prefix server`

## Follow-ups
- Fill the CLAUDE.md "Commands" table (design.md, proposed table) after merge.
