# 005 — Do not leak internal error messages in 500 responses

**Type:** bug (security)
**Spec:** n/a: small fix (project rule "never leak stack traces / internals to clients")
**Branch / worktree:** agent/hide-500-message

## Goal
`apiErrorHandler` in `src/api/middleware/error-handler.ts` returns `err.message` to the client for unexpected
errors (status 500). That message can contain internal details (SQL, Prisma, file paths). Clients must get a
generic message; the real error is still logged on the server.

## Scope
- Files touched:
  - `src/api/middleware/error-handler.ts`:
    - Generic branch (not `ZodError`, not `AppError`): respond `500` with
      `{ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } }`.
      Keep `console.error('[API Error]', err)` so the real error is logged.
    - `AppError` branch: when the resolved status is `500` (code `INTERNAL_ERROR` or any unmapped code),
      use the same generic message and `details: null`, and log the original error with `console.error`.
      All 4xx/409/422/503 responses stay exactly as today.
  - `tests/api/error-handler.test.ts` (new): mounts `apiErrorHandler` on a tiny Express app with test-only routes
    that throw; no database needed.
- Out of scope:
  - The MCP error path (`toMcpErrorResponse` in `src/errors/app-error.ts`).
  - Changing any 4xx response or error code.
  - Structured logging / log levels.

## Acceptance criteria (each one has a test)
- [ ] Given a route that throws `new Error('db password=secret')`, when it is called, then status is 500 and the body
      is exactly `{ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } }` (no `secret`)
      → `tests/api/error-handler.test.ts`
- [ ] Given the same route, when it is called, then `console.error` is called with the original error
      (spy with `vi.spyOn`) → `tests/api/error-handler.test.ts`
- [ ] Given a route that throws `new AppError('INTERNAL_ERROR', 'internal detail')`, when it is called, then status is
      500, the message is the generic one and `details` is `null` → `tests/api/error-handler.test.ts`
- [ ] Given a route that throws `AppError.roomNotFound('room_x')`, when it is called, then status is 404 and the body
      is unchanged (`code: 'ROOM_NOT_FOUND'`, original message, `details: { roomId: 'room_x' }`)
      → `tests/api/error-handler.test.ts`
- [ ] Given the existing API tests, when they run, then they pass unchanged → `tests/api/api-routes.test.ts`

## Verify
- `npx tsc --noEmit`
- `npx vitest run tests/api/error-handler.test.ts tests/api/api-routes.test.ts`
- `npm test`

## Follow-ups
- MCP path: `toMcpErrorResponse` also returns `error.message` for unexpected errors (via `AppError.from`).
  Needs its own ticket.
- Test DB isolation: two `npm test` runs that overlap on the same `.env.test` database fail count-based
  assertions (`api-routes` pagination, `booking-service-queries` offset). Make a second run fail fast, or take a
  lock, when the test DB is already in use.
