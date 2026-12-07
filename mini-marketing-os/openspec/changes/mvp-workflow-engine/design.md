# Design: MVP workflow engine

## Context

See `proposal.md` (Why). The repo is empty except for setup. Domain rules live in the
`marketing-domain` skill; project rules in `CLAUDE.md`. The Stop hook (`.claude/hooks/verify.mjs`)
looks for `package.json` in `.`, `server/`, `web/` and runs the scripts `typecheck`, `lint`, `build`,
`test` that exist. `rf-playground/` (in the parent repo) already has working React Flow nodes and
client-side graph checks to reuse.

## Goals / Non-Goals

**Goals:**
- Smallest end-to-end loop: draw → save → validate → run → see status per node.
- Every external call goes through an interface with a fake implementation.
- Tickets small enough for one agent session, and parallel waves that never share files.

**Non-Goals:**
- Multi-instance safety (one server process is assumed; no job queue, no `SKIP LOCKED`).
- Auth, users, multi-tenant rules.
- Live updates via Supabase Realtime (polling in MVP).

## Decisions

### D1. Folder structure — two packages, no workspace tooling
```
mini-marketing-os/
├── server/
│   ├── package.json          scripts: dev, typecheck, lint?, build, test
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── app.ts            express app, all routers pre-registered (see D8)
│   │   ├── server.ts         listen on 3001
│   │   ├── errors.ts         AppError + error codes + error-handler middleware
│   │   ├── db/prisma.ts      singleton client
│   │   ├── domain/metrics.ts computed metrics (pure)
│   │   ├── workflow/         workflow.schema.ts (zod), validate-graph.ts (pure)
│   │   ├── providers/        ads.ts, video.ts (interfaces + fakes)
│   │   ├── runs/             run-engine.ts, handlers.ts, video-handler.ts
│   │   ├── services/         experiments.service.ts, workflows.service.ts
│   │   └── routes/           experiments / workflows / runs / webhooks .router.ts
│   └── tests/                unit/, api/, setup-env.ts
└── web/
    ├── package.json          scripts: dev, typecheck, lint, build
    └── src/                  App.tsx, api.ts, nodes/*.tsx, RunStatus.tsx
```
Why: simple, matches the hook's `PACKAGE_DIRS`. Alternative: npm workspaces / shared package for the
zod schema — rejected for MVP; the server owns validation and the web calls `POST /api/workflows/validate`.

### D2. Data model (Prisma, PostgreSQL)
| Table | Fields | Notes |
|---|---|---|
| `projects` | id uuid, name, created_at | |
| `experiments` | id, project_id → projects, name, hypothesis, primary_metric (`CPA`/`CTR`/`ROAS`), status (`DRAFT`/`RUNNING`/`DONE`), decision text?, created_at | |
| `variants` | id, experiment_id → experiments, key (`A`, `B`, …), name, description? | unique (experiment_id, key) |
| `metrics` | id, variant_id → variants, date (date), impressions, clicks, conversions, spend_cents, revenue_cents (all int ≥ 0) | unique (variant_id, date); raw numbers only |
| `workflows` | id, project_id → projects, name, graph jsonb, created_at, updated_at | graph is validated before save |
| `workflow_runs` | id, workflow_id → workflows, graph_snapshot jsonb, status, error_code?, started_at, finished_at? | snapshot = run is not affected by later edits |
| `node_runs` | id, run_id → workflow_runs, node_id, node_type, status, attempt, output jsonb?, error_code?, started_at?, finished_at? | unique (run_id, node_id) |
| `campaigns` | id, node_run_id → node_runs, provider_campaign_id, name, daily_budget_cents, status | status always `PAUSED` at create |
| `video_jobs` | id, node_run_id → node_runs (unique), provider_job_id (unique), status (`QUEUED`/`SUCCEEDED`/`FAILED`), video_url?, created_at, updated_at | |

Run status: `RUNNING`, `WAITING`, `DONE`, `FAILED`. Node status: `PENDING`, `RUNNING`, `WAITING`,
`DONE`, `FAILED`, `SKIPPED`. Foreign keys `onDelete: Restrict`.
Money: integer cents everywhere. Metrics and CPA etc. are computed in `domain/metrics.ts`
(sum raw numbers first, then divide; divide-by-zero → `null`).

### D3. Workflow JSON shape (version 1)
```json
{
  "version": 1,
  "nodes": [
    { "id": "n1", "type": "start",     "position": { "x": 0, "y": 0 }, "data": {} },
    { "id": "n2", "type": "audience",  "position": { "x": 0, "y": 0 }, "data": { "country": "AZ", "ageMin": 18, "ageMax": 35 } },
    { "id": "n3", "type": "video",     "position": { "x": 0, "y": 0 }, "data": { "prompt": "15s product demo" } },
    { "id": "n4", "type": "campaign",  "position": { "x": 0, "y": 0 }, "data": { "name": "Test A", "dailyBudgetCents": 5000 } },
    { "id": "n5", "type": "condition", "position": { "x": 0, "y": 0 }, "data": { "maxCpaCents": 2000 } }
  ],
  "edges": [
    { "id": "e1", "source": "n1", "target": "n2" },
    { "id": "e4", "source": "n5", "target": "n6", "sourceHandle": "yes" }
  ]
}
```
Same field names as React Flow, so the editor can send its state almost unchanged.
Node data (zod, strict): audience `country` 2-letter uppercase, `ageMin`/`ageMax` int 13–100,
`ageMin ≤ ageMax`; video `prompt` 1–500 chars; campaign `name` 1–100 chars, `dailyBudgetCents` int
100–100000 (the cap); condition `maxCpaCents` int > 0. Max 50 nodes, 100 edges.

Graph rules (`validate-graph.ts`, pure, returns a list of `{ code, nodeId?, edgeId?, message }`):
`START_COUNT` (exactly one start), `START_HAS_INCOMING`, `UNKNOWN_NODE` (edge points to missing node),
`DUPLICATE_ID`, `CYCLE`, `UNREACHABLE` (node not reachable from Start = "unconnected"),
`BAD_HANDLE` (condition edges need `yes`/`no`, at most one edge per handle; other edges no handle).

### D4. Run engine (in-process)
- `POST /api/workflows/:id/runs`: load workflow, validate graph again, in one transaction create
  `workflow_runs` (snapshot) + one `node_runs` row per node (`PENDING`). After commit, start execution
  with `setImmediate` (never call providers inside a transaction). Respond `202 { runId }`.
- Execution: topological order (Kahn) from Start. A node runs when all its parents are `DONE`.
  Each node: `RUNNING` → handler → `DONE` (+ `output`) or `FAILED` (+ `error_code`).
- Handlers (`runs/handlers.ts`): `start`, `audience` (passes data on as output), `campaign`
  (ads provider, D5), `condition` (reads the nearest upstream campaign output; `cpaCents` null or
  `> maxCpaCents` → `no`, else `yes`; children on the other handle and all their descendants that have
  no other DONE path → `SKIPPED`). `video` lives in `runs/video-handler.ts` (D6).
- Failures: provider errors retried up to 3 attempts with short backoff (configurable, 0 ms in tests);
  then node `FAILED`, run `FAILED`, remaining `PENDING` nodes → `SKIPPED`.
- Waiting: a handler may return `WAITING`; run becomes `WAITING`; `resumeNode(runId, nodeId, result)`
  continues execution. Engine API is generic so step 7 (logs) and Realtime can hook in later.
- On server start: runs left in `RUNNING` are marked `FAILED` with `SERVER_RESTART` (simple, honest;
  recovery is a follow-up).

Alternative considered: a job queue (BullMQ / pg-boss) — rejected for MVP (extra infra).

### D5. Ads provider (fake)
```ts
interface AdsProvider {
  createCampaign(input: { name: string; dailyBudgetCents: number; audience: Audience }): Promise<{ providerCampaignId: string }>;
  getDailyMetrics(providerCampaignId: string, days: number): Promise<RawDailyMetrics[]>;
}
```
`FakeAdsProvider`: deterministic numbers from a seed (campaign id) so tests are stable; can be told to
fail N times (for retry tests). The **handler** forces `status: 'PAUSED'` and rejects a budget above the
cap — the provider input never decides it. Campaign node output: `{ campaignId, totals, cpaCents }`.

### D6. Video provider (fake, async) + webhook
```ts
interface VideoProvider {
  startJob(input: { prompt: string; callbackUrl: string }): Promise<{ providerJobId: string }>;
}
```
- Handler: insert `video_jobs` (`QUEUED`), commit, then call `startJob`; node → `WAITING`.
- `FakeVideoProvider` after `delayMs` (config; tests call the webhook directly) POSTs to
  `/api/webhooks/video` `{ providerJobId, status: "succeeded" | "failed", videoUrl? }`.
- Webhook: zod-validated; unknown `providerJobId` → 404; job already final → `200 { duplicate: true }`
  and no state change (idempotent); else update job and call `resumeNode` (`DONE` with `videoUrl`
  output, or `FAILED` with `VIDEO_FAILED`).
- Timeout: if a job is still `QUEUED` after `videoTimeoutMs` (config, default 60 s) → node `FAILED`
  `VIDEO_TIMEOUT` (in-process timer).

### D7. API endpoints and errors
| Method | Path | Result |
|---|---|---|
| GET | `/health` | `200 { ok: true }` |
| POST / GET | `/api/projects` | create / list |
| POST | `/api/projects/:projectId/experiments` | create experiment |
| GET | `/api/experiments/:id` | experiment + variants |
| POST | `/api/experiments/:id/variants` | create variant (409 on duplicate key) |
| PUT | `/api/variants/:id/metrics/:date` | upsert raw daily metrics |
| GET | `/api/experiments/:id/report` | per-variant totals + computed CTR, CPC, CR, CPA, ROAS |
| POST | `/api/workflows/validate` | `200 { valid, errors[] }` (no DB) |
| POST | `/api/projects/:projectId/workflows` | create (422 if invalid) |
| GET / PUT | `/api/workflows/:id` | load / replace graph (422 if invalid) |
| POST | `/api/workflows/:id/runs` | `202 { runId }` (422 if invalid) |
| GET | `/api/runs/:id` | run + node_runs |
| POST | `/api/webhooks/video` | see D6 |

Error body: `{ "error": { "code", "message", "details"? } }`. Codes: `INVALID_INPUT` 400 (zod),
`NOT_FOUND` 404, `CONFLICT` 409, `INVALID_WORKFLOW` 422 (details = graph errors), `INTERNAL` 500
(generic message, no stack, no internal text).

### D8. No shared files between parallel tickets
Ticket 001 creates `app.ts` with **all** routers already registered from empty router files
(`experiments`, `workflows`, `runs`, `webhooks`) and all error codes. Ticket 001 also installs **all**
server dependencies, ticket 002 all web dependencies, ticket 003 the **full** Prisma schema. Later
tickets only fill their own files, so parallel worktrees never edit the same file.

### D9. Tests and databases
- Vitest in `server/` (`tests/unit` pure, `tests/api` with supertest). Web: typecheck + lint + build
  (no web test runner in MVP).
- `tests/helpers/test-db.ts` (imported only by DB tests) uses `TEST_DATABASE_URL` and refuses if it is missing or equals
  `DATABASE_URL` (never print either value). DB tests fail with a clear message instead of touching
  the dev database.
- The agent creates migrations with `npx prisma migrate dev --create-only`; the **user** applies them.

### D10. Web
`web/` = Vite react-ts + `@xyflow/react`. Node components copied from `rf-playground/src/*Node.tsx`.
Vite proxy `/api` → `http://localhost:3001`. `api.ts` = small typed fetch helpers. Run view polls
`GET /api/runs/:id` every 1 s until `DONE`/`FAILED`; node border color by status.

### Proposed "Commands" table for CLAUDE.md
| Task | Command |
|---|---|
| Install | `npm install --prefix server` · `npm install --prefix web` |
| Typecheck | `npm run typecheck --prefix server` · `npm run typecheck --prefix web` |
| Lint (web) | `npm run lint --prefix web` |
| Build | `npm run build --prefix server` · `npm run build --prefix web` |
| Tests (server) | `npm test --prefix server` (needs `TEST_DATABASE_URL`) |
| One test file | `cd server && npx vitest run tests/unit/<file>.test.ts` |
| API dev (3001) | `npm run dev --prefix server` |
| Web dev (5173) | `npm run dev --prefix web` |
| New migration | `cd server && npx prisma migrate dev --create-only --name <name>` (user applies) |

## Risks / Trade-offs

- [In-process execution loses state on restart] → runs left `RUNNING` are marked `FAILED SERVER_RESTART`; real queue later.
- [Fake webhook has no signature] → acceptable locally; signature check is a follow-up before any public URL.
- [Polling instead of Realtime] → fine for MVP; Realtime in step 9.
- [Tests need a real Postgres] → user provides `TEST_DATABASE_URL`; pure logic (metrics, graph, providers) is unit-tested without DB.
- [Condition reads "nearest upstream campaign"] → ambiguous if two campaigns are upstream; validation does not forbid it, engine takes the closest by edge distance and the spec states it.

## Migration Plan

New project, no existing data. One migration `init` created by the agent (`--create-only`); the user
reviews and applies it to the dev DB and the test DB. Rollback = drop the dev database (it is practice data).

## Open Questions

- Default `videoTimeoutMs` and fake delay values can be tuned later without changing specs.
