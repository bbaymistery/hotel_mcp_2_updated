# Mini Marketing OS — project rules

A small practice copy of a "Marketing OS": a visual workflow (Start → Audience → Video → Campaign → Condition)
that runs on the backend, with fake ad and video APIs. Steps and status: `README.md`.

## Stack (planned)
- Backend: Node 22 + TypeScript + Express + Prisma + PostgreSQL (Supabase later)
- Frontend: React + Vite + @xyflow/react
- Tests: Vitest · package manager: npm
- Folder structure: not decided yet (the user sets it up). Fill in the Commands table after that.

## Commands
| Task | Command |
|---|---|
| (to fill after the folder structure is set) | |

## Rules
- Money is integer cents. Never floats.
- Metrics store raw numbers; CTR / CPC / CPA / ROAS are computed, never stored. See the `marketing-domain` skill.
- Campaigns are always created `PAUSED`.
- Every endpoint validates input with zod. Every new endpoint has a test.
- TypeScript: no `any`, no `as any`, no `@ts-ignore`.
- No real ad or video APIs: fake adapters behind an interface.
- Errors never leak stack traces or internal messages to clients.

## Security
- Agents never read, print or create `.env` files or keys. The user writes them.
- Agents never touch a production database. Tests use a separate test database.
- Never commit, push or merge unless the user asks.

## Agent workflow
- Spec first for new behavior (`spec-first` skill, OpenSpec in `openspec/`).
- Work items: `tickets/NNN-*.md` (`/ticket`, template `tickets/TEMPLATE.md`). Stay inside a ticket's scope; extras go under "Follow-ups".
- One ticket = one branch / worktree (`agent/<slug>`) = one focused diff.
- Stop hook (`.claude/hooks/verify.mjs`) runs typecheck / lint / build / test before "done".
- Review before merge: `code-reviewer` agent, then `/judge`.
