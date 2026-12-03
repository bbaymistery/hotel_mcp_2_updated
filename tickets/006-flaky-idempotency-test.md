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
- [x] Given the fix, when `tests/api/api-routes.test.ts` is run 20 times in a row, then it passes 20/20
      (record the command and the result in Findings) → `tests/api/api-routes.test.ts`
- [x] Given the test, when it runs, then it still checks 201 → 200 replay (same `booking_id`) → 409 `IDEMPOTENCY_CONFLICT`;
      no assertion is removed or weakened → `tests/api/api-routes.test.ts`
- [x] Given the full suite, when `npm test` runs, then all files pass → `tests/api/api-routes.test.ts`

## Verify
- `npx tsc --noEmit`
- `for ($i=1; $i -le 20; $i++) { npx vitest run tests/api/api-routes.test.ts }` (PowerShell), count failures
- `npm test`

## Findings
**Root cause: two test runs at the same time against one shared test database.** The first request returned
**409 `ROOM_UNAVAILABLE`** ("Room 'room_queen_102' is already booked…"), not 201.

- Reproduce (before fix), single process: 20 runs in a row of `npx vitest run tests/api/api-routes.test.ts`
  gave **0/20 failures**. One run by itself never fails.
- Reproduce (before fix), two processes at once: 2 × `npx vitest run tests/api/api-routes.test.ts` in parallel,
  5 rounds, gave a **failure in every round**. The temporary debug log showed
  `res1 409 {"error":{"code":"ROOM_UNAVAILABLE",...}}` for `room_queen_102`.
- Why: the room and dates were hard-coded. Run A creates the 2029-08-20..24 booking. Run B, sharing the same database,
  then gets 409 from the in-transaction overlap check, which is correct behavior. Run B's `beforeAll` cleanup can also
  delete Run A's rows in the middle of Run A's test. `.env.test` is gitignored and copied per worktree. The main
  checkout and `hootel-wt-500` have byte-identical `.env.test` files (same hash), so parallel worktrees share one
  test DB. Tickets 003 and 004 were worked on in parallel worktrees, which matches the one-off failure.
- Hypothesis "leftover row": rejected on its own. `beforeAll` deletes every 2029-08 booking (check-out ≤ 08-31,
  which covers 08-24), so a leftover row only matters when another run inserts it after that cleanup.
- Hypothesis "`Date.now()` keys colliding": not the cause. Within one run the prefixes differ. Across runs a
  same-millisecond match on the same payload would give a 200 replay, not the 409 that was seen. Removed anyway
  (now `randomUUID()`).
- Not a `BookingService` bug: 409 is the correct answer for an overlapping booking.

**Fix (test only):** the test now uses a `randomUUID()` idempotency key and a random 4-night window in 2040–2099
(no other test uses those years). It deletes only its own row (by idempotency key) in a `finally` block. All
assertions are unchanged: 201 → 200 replay (same `booking_id`) → 409 `IDEMPOTENCY_CONFLICT`.

**Verify (after fix):**
- `npx tsc --noEmit`: exit 0
- `for ($i=1; $i -le 20; $i++) { npx vitest run tests/api/api-routes.test.ts }`: **20/20 passed**
- Two processes at once running only this test (`-t "idempotent replay and conflicts"`), 5 rounds: **10/10 passed**
- `npm test`: 16/16 files, 71/71 tests passed. Note: `tests/mcp/mcp-stdio.test.ts` needs `npm run build` first
  (it starts `dist/src/index.js`). In a fresh worktree without `dist/` it fails with "Connection closed".

Remaining chance of a clash: two runs at the same moment collide only if their random check-in days fall within
4 days of each other, about 7/21000 (~0.03%) per pair of concurrent runs.

## Follow-ups
Closed as is: the remaining ~0.03% collision chance between concurrent runs is accepted.

- **Per-worktree test databases** (planned as part of a worktree setup script). This is the real fix for the
  shared-DB root cause. Today the main checkout and `hootel-wt-500` have byte-identical `.env.test` files, so they
  share one test DB. A separate DB per worktree also fixes the other tests that break when runs overlap:
  - In `tests/api/api-routes.test.ts`:
    - `creates a confirmed booking` (`room_deluxe_101`) and `Idempotency-Key HTTP header` (`room_cozy_301`), plus the
      pagination `beforeAll`, use hard-coded 2029-08 dates and get 409 when runs overlap.
    - The shared `beforeAll` cleanup (`deleteMany` over all of 2029-08) can delete another run's rows.
  - `GET /api/bookings pagination > returns non-overlapping, contiguous pages` reads the whole table in three
    requests, so a concurrent write shifts the pages. Seen failing during the judge review.
  - `tests/integration/booking-service-queries.test.ts:62` (`listBookings ... newest first`) failed once in the
    Stop hook while another run was writing bookings.
- **`npm test` needs a build in fresh worktrees.** `tests/mcp/mcp-stdio.test.ts` starts `dist/src/index.js` and fails
  with "Connection closed" without a prior `npm run build`. Build it in the worktree setup script, or use a vitest
  `globalSetup`, or document it in the Commands table.
- **Orphan rows in 2040–2099** (judge, minor). Cleanup in `finally` covers assertion failures, but not a killed
  process. No `beforeAll` cleans that range, so leftover `room_queen_102` rows slowly raise the collision chance.
  Option: a guarded sweep of `idem.user@example.com` bookings in 2040–2099 before the test.
- **Outbox and customer rows left behind** (judge, nit). The idempotency test's cleanup deletes only the booking. The
  `booking.created` row in `webhook_outbox` and the `idem.user@example.com` customer stay. They are harmless (no
  foreign keys) and the same as before the fix, but they accumulate.
