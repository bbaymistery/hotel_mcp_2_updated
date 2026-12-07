# 003 — Database schema + test DB guard

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/ (design D2, D9) · tasks group 3
**Branch / worktree:** agent/mmo-003-database-schema
**Wave:** 2 (parallel with 004, 005, 006) · **Depends on:** 001

## Goal
The FULL Prisma schema for all MVP tables in one migration (so later tickets never edit the schema),
plus a guard so DB tests can only touch the test database.

## Scope
- Files: `server/prisma/schema.prisma`, `server/prisma/migrations/<ts>_init/migration.sql`,
  `server/src/db/prisma.ts` (singleton), `server/tests/helpers/test-db.ts`
- Tables and enums exactly as design D2 (snake_case table names via `@@map`, integer cents, unique
  `(variant_id, date)`, `(experiment_id, key)`, `(run_id, node_id)`, `video_jobs.provider_job_id`,
  `onDelete: Restrict`).
- Migration: create it WITHOUT applying. `prisma migrate dev --create-only` needs a DB connection; if no
  DB is available, generate the SQL with `prisma migrate diff --from-empty --to-schema ...` (check the
  current Prisma CLI flags; do not guess). The **user** applies the migration.
- `test-db.ts`: reads `TEST_DATABASE_URL`; throws a clear error if it is missing or equals
  `DATABASE_URL`; never prints either value. Exports a Prisma client for DB tests and a `resetDb()` that
  deletes rows in FK order. Only DB tests import it (unit tests must run without a database).
- Do NOT read or create `.env`.
- Out of scope: any service or route.

## Acceptance criteria (each one has a test)
- [ ] Given the schema, when `npx prisma validate` runs in `server/`, then it passes
- [ ] Given `TEST_DATABASE_URL` is missing, when the guard runs, then it throws "TEST_DATABASE_URL is not set" → `server/tests/unit/test-db-guard.test.ts`
- [ ] Given `TEST_DATABASE_URL` equals `DATABASE_URL`, when the guard runs, then it throws and the error message does not contain the URL → `server/tests/unit/test-db-guard.test.ts`

## Verify
- `cd server && npx prisma validate`
- `npx vitest run tests/unit/test-db-guard.test.ts` (in `server/`)

## Follow-ups
- User: write `server/.env` (`DATABASE_URL`, `TEST_DATABASE_URL`) and apply the migration to both databases.
