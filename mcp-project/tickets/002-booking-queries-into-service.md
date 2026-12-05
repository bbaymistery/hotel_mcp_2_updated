# 002 — Move booking list/get queries into BookingService

**Type:** refactor
**Spec:** n/a: small refactor (project rule "routes are thin; delegate to services")
**Branch / worktree:** agent/booking-service

## Goal
`GET /api/bookings` and `GET /api/bookings/:id` currently query Prisma directly inside
`src/api/routes/booking.router.ts`. Move these queries into `BookingService` so the router stays thin,
like `POST /api/bookings` already does. HTTP behavior (status codes, response bodies) must not change.

## Scope
- Files touched:
  - `src/services/booking.service.ts`: add two methods
    - `listBookings({ limit, offset })`: same query as today (`$transaction` with `findMany` + `count`,
      `RepeatableRead`, `orderBy: [{ created_at: 'desc' }, { id: 'desc' }]`, `include: { room, customer }`);
      returns `{ total, bookings }`.
    - `getBookingById(id)`: same `findUnique` with `include: { room, customer }`; returns the booking or `null`.
  - `src/api/routes/booking.router.ts`: both GET handlers call the service; no `prisma.` calls left in the GET
    handlers. Input parsing (`ListBookingsQuerySchema`, id check) and response mapping stay in the router.
    The 404 body for a missing booking stays exactly as today (`{ error: { code: 'NOT_FOUND', message } }`).
  - `tests/integration/booking-service-queries.test.ts` (new): service-level tests for the two methods.
- Out of scope:
  - Changing response shapes, status codes or the 404 error format (e.g. moving it to `AppError`).
  - Auth on GET routes, hiding customer emails.
  - Removing the `prisma` parameter from `createBookingRouter` (other code may still use it).

## Acceptance criteria (each one has a test)
- [ ] Given existing bookings, when `GET /api/bookings` and `GET /api/bookings/:id` are called, then responses
      are identical to before (all existing tests pass unchanged) → `tests/api/api-routes.test.ts`
- [ ] Given N bookings, when `bookingService.listBookings({ limit: 2, offset: 0 })` is called, then it returns
      at most 2 bookings ordered by `created_at` desc and `total` equals the DB-wide booking count
      → `tests/integration/booking-service-queries.test.ts`
- [ ] Given an offset past the end, when `listBookings` is called, then `bookings` is empty and `total` is unchanged
      → `tests/integration/booking-service-queries.test.ts`
- [ ] Given an existing booking id, when `getBookingById(id)` is called, then it returns that booking with `room`
      and `customer` included → `tests/integration/booking-service-queries.test.ts`
- [ ] Given an unknown id, when `getBookingById(id)` is called, then it returns `null`
      → `tests/integration/booking-service-queries.test.ts`

## Verify
- `npx tsc --noEmit`
- `npx vitest run tests/api/api-routes.test.ts tests/integration/booking-service-queries.test.ts`
- `npm test`

## Follow-ups
- Missing-booking 404 is built inline in the router instead of through `AppError` + error-handler middleware
  (project rule). Separate ticket: add `BOOKING_NOT_FOUND` to `AppError`.
- GET /api/bookings has no auth and exposes customer emails.
