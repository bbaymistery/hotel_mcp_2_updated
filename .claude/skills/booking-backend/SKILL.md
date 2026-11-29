---
name: booking-backend
description: Rules for this project's booking, availability, database and webhook logic. Use when changing src/services/ (booking, availability, webhook), Prisma schema or migrations, transactions, double-booking prevention, or the webhook outbox.
---

# Booking Backend (hotel-booking)

## Database
- PostgreSQL on Neon through Prisma 7 (`src/db/prisma.ts`). Not SQLite.
- Schema: `prisma/schema.prisma`. Change it only with a new migration in `prisma/migrations/`; never edit existing migrations.
- Money: integer cents (`total_price_cents`, `price_per_night_cents`) via `src/utils/money.ts`.

## Booking flow (`src/services/booking.service.ts`)
1. Validate input (zod, `src/schemas/booking.schema.ts`).
2. Idempotency: the same `idempotency_key` with the same payload returns the original booking (replay), not a new one.
3. In one `prisma.$transaction`: room exists and is bookable, capacity, overlap check, create booking, insert outbox event.
4. Overlap rule is half-open `[check_in, check_out)`: a stay ending on the 3rd does not clash with one starting on the 3rd.
5. Concurrency: the PostgreSQL `EXCLUDE USING gist` constraint on `(room_id, daterange)` is the final guard.
   Its violation (code `23P01`) is mapped to a "room not available" error. Keep both the in-transaction check and the constraint.

## Webhooks (transactional outbox)
- The `booking.created` event is written to `webhook_outbox` inside the booking transaction, with status `PENDING`.
- Dispatch happens only after commit (`triggerAsyncDispatch`). A failed or rolled-back booking must never produce an event.
- Retries: 5 attempts total, delays 1s / 5s / 15s / 30s, then `FAILED` (`src/config/index.ts`).
- On startup `recoverPendingEvents()` resends `PENDING` events (crash recovery).
- The receiver dedupes by event id (at-least-once delivery).

## Errors
Typed errors from `src/errors/app-error.ts` for: invalid input, missing room, room unavailable, capacity exceeded, database or transaction failure.

## Tests that guard this logic
`tests/integration/`: booking-transaction, concurrency-double-booking, postgres-concurrency, idempotency, outbox-lifecycle, crash-recovery. Run the relevant ones after any change here.
