# 006 — Investigate and fix flaky idempotency test

**Type:** test (flaky)
**Spec:** n/a: test reliability
**Branch / worktree:** agent/flaky-idempotency-test

## Goal
`POST /api/bookings handles idempotent replay and conflicts` in `tests/api/api-routes.test.ts` failed once
during ticket 003 (`expected 201` on the first request, run as a single file) and passed on every rerun.
Find the root cause and make the test deterministic. A flaky test can turn the Stop hook red at random.

## Scope
- Step 1, reproduce: run `npx vitest run tests/api/api-routes.test.ts` at least 20 times in a row and record
  how often it fails. On failure, log the actual status and response body of the first request
  (temporary debug output, removed before finishing).
- Step 2, root cause: explain in the ticket's "Findings" section (add it) what returned instead of 201 and why.
  Starting hypotheses (verify, do not assume):
  - A leftover booking for `room_queen_102` on 2029-08-20..24 makes the first request return 409 `ROOM_UNAVAILABLE`
    (cleanup runs only in `beforeAll`, with `check_out lte 2029-08-31`).
  - Two runs against the same test database at the same time (parallel worktrees sharing one Neon branch).
  - `Date.now()`-based idempotency keys colliding.
- Step 3, fix in the test only: e.g. clean up the exact rows this test creates (before and after), or use unique
  dates/keys per run. Files touched: `tests/api/api-routes.test.ts`.
- Out of scope:
  - Production code (`src/`). If the root cause is a real bug in `BookingService`, stop, write it under
    Findings and Follow-ups, and do not fix it here.
  - Other flaky tests or other test files.

## Acceptance criteria (each one has a test)
- [ ] Given the fix, when `tests/api/api-routes.test.ts` is run 20 times in a row, then it passes 20/20
      (record the command and the result in Findings) → `tests/api/api-routes.test.ts`
- [ ] Given the test, when it runs, then it still checks 201 → 200 replay (same `booking_id`) → 409 `IDEMPOTENCY_CONFLICT`;
      no assertion is removed or weakened → `tests/api/api-routes.test.ts`
- [ ] Given the full suite, when `npm test` runs, then all files pass → `tests/api/api-routes.test.ts`

## Verify
- `npx tsc --noEmit`
- `for ($i=1; $i -le 20; $i++) { npx vitest run tests/api/api-routes.test.ts }` (PowerShell), count failures
- `npm test`

## Findings
(filled in by the agent)

## Follow-ups
(none yet)
