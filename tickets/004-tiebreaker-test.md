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
  - Insert 3 bookings with known ids (e.g. `bkg_tiebreak_a`, `bkg_tiebreak_b`, `bkg_tiebreak_c`), **in that order**,
    all with the same `created_at` far in the future (e.g. `2099-01-01T00:00:00.000Z`) so they are the newest rows.
  - Use `room_deluxe_101` and non-overlapping dates inside March 2030, so the file's existing
    `beforeEach` / `afterEach` cleanup (`dateRange`) removes them. Create or reuse a customer as needed.
- Out of scope:
  - Any change to production code (`src/`). If the test fails because the code is wrong, stop and report.
  - Testing the RepeatableRead isolation level.
  - Other test files.

## Acceptance criteria (each one has a test)
- [ ] Given 3 bookings with the same `created_at` inserted as a, b, c, when `listBookings({ limit: 3, offset: 0 })`
      is called, then the ids come back as `[c, b, a]` → `tests/integration/booking-service-queries.test.ts`
- [ ] Given the same 3 bookings, when pages `{ limit: 2, offset: 0 }` and `{ limit: 2, offset: 2 }` are read,
      then page 1 is `[c, b]`, page 2 starts with `a`, and no id appears on both pages
      → `tests/integration/booking-service-queries.test.ts`
- [ ] Given the existing 4 tests in this file, when the file runs, then they all still pass unchanged
      → `tests/integration/booking-service-queries.test.ts`

## Verify
- `npx tsc --noEmit`
- `npx vitest run tests/integration/booking-service-queries.test.ts`
- `npm test`

## Follow-ups
(none yet)
