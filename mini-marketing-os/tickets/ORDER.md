# Ticket order (mvp-workflow-engine)

Spec: `openspec/changes/mvp-workflow-engine/`. Tickets in the same wave touch different files and can run
in parallel worktrees. Start a wave only after the tickets it depends on are merged into `mini-marketing-os`.

| Wave | Tickets (parallel) | Needs merged |
|---|---|---|
| 1 | 001 server scaffold · 002 web scaffold | — |
| 2 | 003 database schema · 004 computed metrics · 005 workflow schema · 006 fake providers | 001 |
| — | **User:** write `server/.env` (`DATABASE_URL`, `TEST_DATABASE_URL`), apply the `init` migration to both DBs | 003 |
| 3 | 007 experiments API · 008 workflows API · 011 web editor | 007: 003+004 · 008: 003+005 · 011: 002 |
| 4 | 009 run engine | 004, 006, 008 |
| 5 | 010 video webhook · 012 web run view | 010: 009 · 012: 009+011 |
| end | tasks 13.1 integration check (manual, both dev servers) | all |

Why no file conflicts: 001 installs all server deps and pre-registers all routers; 002 installs all web
deps; 003 writes the whole Prisma schema (design D8). 012 edits 011's files, so it waits for 011.
