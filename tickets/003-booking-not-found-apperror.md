# 003 — Use AppError for missing-booking 404

**Type:** refactor
**Spec:** n/a: small fix (project rule "errors go through `src/errors/app-error.ts` and the error-handler middleware")
**Branch / worktree:** agent/booking-404-apperror

## Goal
`GET /api/bookings/:id` builds its 404 response inline in the router instead of throwing an `AppError`.
Route it through `AppError` and the error-handler middleware, like `ROOM_NOT_FOUND`, so all API errors
share one path and one shape. The status stays 404; the error code becomes `BOOKING_NOT_FOUND`.

## Scope
- Files touched:
  - `src/errors/app-error.ts`: add `'BOOKING_NOT_FOUND'` to `ErrorCode` and a static
    `AppError.bookingNotFound(bookingId)` with message `Booking with ID '<id>' was not found.`
    and details `{ bookingId }`.
  - `src/api/middleware/error-handler.ts`: map `BOOKING_NOT_FOUND` to status 404.
  - `src/api/routes/booking.router.ts`: in `GET /:id`, replace the inline `res.status(404).json(...)` with
    `throw AppError.bookingNotFound(bookingId)` (caught by the existing `try/catch` → `next(error)`).
  - `tests/api/api-routes.test.ts`: extend the existing 404 test to check the body.
- Response change (intended): body for a missing booking becomes
  `{ error: { code: 'BOOKING_NOT_FOUND', message: "Booking with ID '<id>' was not found.", details: { bookingId: '<id>' } } }`
  (before: `code: 'NOT_FOUND'`, no `details`). The client (`client/src`) does not read `NOT_FOUND`.
- Out of scope:
  - Other routes or MCP tools.
  - The generic 500 branch of the error handler.
  - Changes to `BookingService`.

## Acceptance criteria (each one has a test)
- [ ] Given no booking with id `bkg_non_existent_999`, when `GET /api/bookings/bkg_non_existent_999` is called,
      then status is 404 and body is `{ error: { code: 'BOOKING_NOT_FOUND', message: "Booking with ID 'bkg_non_existent_999' was not found.", details: { bookingId: 'bkg_non_existent_999' } } }`
      → `tests/api/api-routes.test.ts`
- [ ] Given an existing booking, when `GET /api/bookings/:id` is called, then the 200 response is unchanged
      (existing test passes without edits) → `tests/api/api-routes.test.ts`

## Verify
- `npx tsc --noEmit`
- `npx vitest run tests/api/api-routes.test.ts`
- `npm test`

## Follow-ups
- Error handler's generic 500 branch returns `err.message` to the client; that can leak internal details
  (project rule: never leak internals to clients).
