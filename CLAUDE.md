# hotel-booking-mcp — project rules

Personal rules come from `~/.claude/CLAUDE.md`. This file adds what is specific to this project.

## What this is
Hotel booking backend exposed three ways: REST API, MCP server (stdio + Streamable HTTP at `/mcp`), and a Gemini chat endpoint.
React client in `client/`. Live: backend on Render, client on Netlify.

## Stack
- Backend: Node 22 + TypeScript (ESM), Express 5, Prisma 7 on PostgreSQL (Neon), zod, `@modelcontextprotocol/sdk`
- Frontend: `client/`, React 19 + Vite 6
- Tests: Vitest (`tests/unit`, `tests/integration`, `tests/api`, `tests/mcp`)

## Commands
| Task | Command |
|---|---|
| Typecheck (backend) | `npx tsc --noEmit` |
| Typecheck (client) | `npx tsc --noEmit -p client` |
| All tests | `npm test` |
| One test file | `npx vitest run tests/unit/<file>.test.ts` |
| API dev server (port 3001) | `npm run start:dev` |
| Client dev (port 3000) | `npm run dev:client` |
| MCP server (stdio) | `npm run build && npm run start:mcp` |

## Layout
- `src/api/routes/*.router.ts`: HTTP routes, thin; delegate to services. `/mcp` endpoint lives in `src/api/app.ts`
- `src/services/*.service.ts`: business logic (availability, booking, webhook, chat)
- `src/tools/*.tool.ts`: MCP tools (`check_availability`, `book_room`); `src/server.ts` registers them
- `src/schemas/`: zod input schemas; `src/models/`: TypeScript types
- `src/webhooks/`: simulated webhook receiver; outbox table `webhook_outbox`
- `prisma/`: schema and migrations; `docs/`: spec and architecture

## Project rules
- Money is integer cents; use `src/utils/money.ts`, never floats.
- Dates go through `src/schemas/date.schema.ts`; check-out must be after check-in.
- Double booking is prevented by a PostgreSQL `EXCLUDE` constraint plus an in-transaction check. Never remove either.
- `booking.created` webhooks are written to the outbox inside the booking transaction and dispatched only after commit.
- Every new route or MCP tool validates input with a zod schema in `src/schemas/` and has a test in `tests/api` or `tests/mcp`.
- Errors go through `src/errors/app-error.ts` and the error-handler middleware; never leak stack traces to clients.
- Do not edit `prisma/migrations/` by hand; create a new migration.

## Warnings
- Integration tests connect to the database in `DATABASE_URL`. Do not run them against the production database without asking.

## Agent workflow
- Work items live in `tickets/NNN-*.md` (template: `tickets/TEMPLATE.md`). Stay inside a ticket's scope; list extras under "Follow-ups".
- One ticket = one branch / worktree (`agent/<slug>`) = one focused diff.
- Review before merge: the `code-reviewer` agent, then `/judge` for a second opinion from other vendors.
