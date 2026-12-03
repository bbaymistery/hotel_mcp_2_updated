# 004 — Test the `id desc` tiebreaker in listBookings

**Type:** test
**Spec:** n/a: test-only follow-up from ticket 002 (Codex judge finding #5)
**Branch / worktree:** agent/tiebreaker-test

## Goal
`BookingService.listBookings` orders by `created_at desc, id desc`. The `id` tiebreaker keeps pages stable
when several bookings share the same `created_at`, but no test proves it. Through the API two bookings never
get the same `created_at`, so the test inserts rows directly with `prisma.booking.create` and a fixed `created_at`.

## Scope
- Files touched:
  - `tests/integration/booking-service-queries.test.ts`: add one `it(...)` (or a small `describe`) for the tiebreaker.
- Test data rules:
  - Insert 3 bookings with known ids `bkg_tiebreak_a`, `bkg_tiebreak_b`, `bkg_tiebreak_c`, **in the order b, c, a**.
    The insertion order must differ from the id order, so `[c, b, a]` can only come from the `id desc` tiebreaker,
    not from insertion (heap) order or its reverse.
  - All three share one `created_at` = now + 10 minutes, so they are the newest rows during the test. Not far in the
    future: if a run dies before cleanup, leftover rows stop being "newest" within minutes and do not disturb other tests.
  - Use `room_deluxe_101` and non-overlapping dates inside March 2030, so the file's existing
    `beforeEach` / `afterEach` cleanup (`dateRange`) removes them. Create or reuse a customer as needed.
- Out of scope:
  - Any change to production code (`src/`). If the test fails because the code is wrong, stop and report.
  - Testing the RepeatableRead isolation level.
  - Other test files.

## Acceptance criteria (each one has a test)
- [x] Given 3 bookings with the same `created_at` inserted as b, c, a, when `listBookings({ limit: 3, offset: 0 })`
      is called, then the ids come back as `[c, b, a]` → `tests/integration/booking-service-queries.test.ts`
- [x] Given the same 3 bookings, when pages `{ limit: 2, offset: 0 }` and `{ limit: 2, offset: 2 }` are read,
      then page 1 is `[c, b]`, page 2 starts with `a`, and no id appears on both pages
      → `tests/integration/booking-service-queries.test.ts`
- [x] Given the existing 4 tests in this file, when the file runs, then they all still pass unchanged
      → `tests/integration/booking-service-queries.test.ts`

## Verify
- `npx tsc --noEmit`
- `npx vitest run tests/integration/booking-service-queries.test.ts`
- `npm test` (`tests/mcp/mcp-stdio.test.ts` needs `npm run build` first in a fresh worktree; it spawns `dist/src/index.js`)

## Mutation check (done once, by hand)
With `{ id: 'desc' }` temporarily removed from `listBookings`' `orderBy` (and restored afterwards):
- The paging test **failed**: page 1 came back `[b, c]` instead of `[c, b]`.
- The `limit: 3` test **still passed**: Postgres happened to return `[c, b, a]` without the tiebreaker.
  On its own it does not catch a missing tiebreaker; the paging test does, so the pair covers it.

## Follow-ups
- **Newest-rows assumption** (judge finding #1, Codex): the tiebreaker tests, like the existing
  `listBookings ... newest first` test, assume their rows are the newest in the whole database, because
  `listBookings` has no filter. Any booking with a later `created_at` breaks the exact-order assertions.
  Low risk today (test files run serially, no other test writes a future `created_at`); a real fix needs a
  dedicated test database per run or a filter on `listBookings`.
- **`cus_tiebreak` leftover** (judge finding #4): the customer upsert reuses `query.tester@example.com`, but if
  that customer does not exist it creates `cus_tiebreak`, which is never deleted. No effect on results; the
  existing tests also leave customers behind. Fix together with general customer cleanup for this file.
