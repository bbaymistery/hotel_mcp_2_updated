# 001 — Add limit/offset pagination to GET /api/bookings

**Type:** feature
**Spec:** n/a: small change (update `docs/hotel-booking-spec.md` only if it documents this endpoint)
**Branch / worktree:** agent/bookings-pagination

## Goal
`GET /api/bookings` currently returns every booking in one response (`findMany` with no `take`), which grows without bound.
Add `limit` / `offset` query parameters so callers can page through bookings, newest first, with a stable order.

## Current behaviour
- Handler: `src/api/routes/booking.router.ts` (`router.get('/')`, lines 37–62)
- Calls `prisma.booking.findMany({ orderBy: { created_at: 'desc' }, include: { room, customer } })`
- Response: `{ total: bookings.length, bookings: [...] }`
- No query validation, no tests for this route. No client code calls it (`client/src/api/client.ts` only POSTs).

## Design
- New zod schema `ListBookingsQuerySchema` in `src/schemas/booking.schema.ts`:
  - `limit`: integer, `1..100`, default `20` (use `z.coerce.number()`, since query values are strings)
  - `offset`: integer, `0..1000000`, default `0` (the cap keeps huge values like `1e300` from reaching Prisma `skip`)
  - Unknown/invalid values → `ZodError` → existing error handler returns `400 INVALID_INPUT`
- Handler parses `req.query` with the schema, then runs `findMany({ skip: offset, take: limit, ... })` and
  `prisma.booking.count()` in one `prisma.$transaction([...], { isolationLevel: RepeatableRead })`, so both
  see the same snapshot (Postgres' default READ COMMITTED gives each statement its own).
- Ordering: `orderBy: [{ created_at: 'desc' }, { id: 'desc' }]`. The `id` tiebreaker keeps pages stable when
  two bookings share a `created_at`. `idx_bookings_created_at` already exists, so no migration is needed.
- Response shape (additive; `bookings[]` item shape is unchanged):
  ```json
  { "total": 57, "limit": 20, "offset": 0, "bookings": [ ... ] }
  ```
  **Behaviour change:** `total` becomes the total number of bookings in the DB, not the length of the page.
  No caller currently depends on it, but note it in the PR description.

## Scope
- Files likely touched:
  - `src/schemas/booking.schema.ts` (add `ListBookingsQuerySchema` + type)
  - `src/api/routes/booking.router.ts` (GET `/` handler)
  - `tests/api/api-routes.test.ts` (new cases)
  - `src/api/server.ts` (optional: add `GET /api/bookings` to the startup route log)
- Out of scope:
  - Cursor/keyset pagination
  - Filtering (by status, room, customer, dates) or configurable sort
  - Moving the list query into `BookingService` (handler stays as it is structured today)
  - MCP tool for listing bookings
  - Client UI for a bookings list

## Acceptance criteria (each one has a test)
All in `tests/api/api-routes.test.ts`. Tests create their own bookings in the `2029-08` range (already cleaned up in `beforeAll`) and assert relative to that data, not to a fixed DB-wide count.

- [x] Given at least 3 bookings exist, when `GET /api/bookings` is called with no query, then it returns 200 with `limit: 20`, `offset: 0`, `bookings.length <= 20`, and `total` equal to `prisma.booking.count()` → `tests/api/api-routes.test.ts`
- [x] Given at least 3 bookings exist, when `GET /api/bookings?limit=2&offset=0` is called, then `bookings.length === 2`, `limit === 2`, and items are ordered by `created_at` desc → `tests/api/api-routes.test.ts`
- [x] Given at least 3 bookings exist, when pages `?limit=2&offset=0` and `?limit=2&offset=2` are fetched, then they share no `booking_id` and page 2 starts with the 3rd booking of `?limit=3&offset=0` → `tests/api/api-routes.test.ts`
- [x] Given `offset` is greater than or equal to `total`, when `GET /api/bookings?offset=<total>` is called, then it returns 200 with `bookings: []` and the correct `total` → `tests/api/api-routes.test.ts`
- [x] Given invalid values (`limit=0`, `limit=101`, `limit=abc`, `limit=1.5`, `offset=-1`, `offset=1000001`, `offset=1e300`), when `GET /api/bookings` is called with each, then it returns 400 with `error.code === 'INVALID_INPUT'` → `tests/api/api-routes.test.ts`

## Verify
- `npx tsc --noEmit`
- `npx vitest run tests/api/api-routes.test.ts`
- `npm test`

> Warning: `tests/api` connects to the DB in `DATABASE_URL`. Confirm it is not production before running.

## Follow-ups
- `GET /api/bookings` has no auth and exposes customer names/emails. Pagination doesn't fix that; consider a separate ticket.
- Consider moving list/get queries from the router into `BookingService` to match the "routes are thin" rule.
- (review) `z.coerce` is lenient: `?offset=` becomes `0` while `?limit=` is 400; `" 5 "`, `1e1`, `0x10` are accepted.
  Consider strict decimal parsing (`z.string().regex(/^\d+$/)...`) or mapping `""` to the default.
- (review) No test exercises the `id desc` tiebreaker (needs rows with identical `created_at`, which the API can't create).
