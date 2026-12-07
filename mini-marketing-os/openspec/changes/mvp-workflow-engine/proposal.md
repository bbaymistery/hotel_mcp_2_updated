# Proposal: MVP workflow engine

## Why

Mini Marketing OS is a practice copy of a real "Marketing OS": a marketer draws a workflow
(Start → Audience → Video → Campaign → Condition), and the backend runs it step by step. Today the
repo has only the setup (rules, hooks, ticket template). The MVP gives the smallest end-to-end loop
that shows every important idea: data model, workflow as JSON, a backend run engine with a status per
node, async work via webhook, and a decision based on CPA. All external APIs are fake.

## What Changes

- **Marketing data:** projects → experiments → variants → daily metrics (raw numbers, money in integer
  cents). A report endpoint computes CTR / CPC / CR / CPA / ROAS; computed values are never stored.
- **Workflow definition:** a workflow is JSON (nodes + edges) saved in Postgres (jsonb) and validated
  (exactly one Start, no cycles, no unconnected nodes, typed node data, Condition uses `yes` / `no`
  outputs).
- **Workflow runs:** "Run" creates a run on the backend, executes nodes in topological order from
  Start and stores a status per node (`pending → running → waiting → done / failed / skipped`).
  A Condition follows only one branch; the other branch is `skipped`.
- **Ad campaigns (fake):** the Campaign node creates a campaign through a fake ads provider, always
  `PAUSED`, with a daily budget cap enforced in code, and reads fake daily metrics.
- **Video generation (fake, async):** the Video node starts a job through a fake video provider; the
  node waits until the provider calls our webhook; the webhook is idempotent; a timeout fails the node.
- **Web editor:** the 5 node types from `rf-playground` move into `web/`; workflows are saved/loaded
  through the API; a Run button shows each node's live status (polling).

## Capabilities

### New Capabilities
- `marketing-experiments`: projects, experiments, variants, raw daily metrics and the computed report.
- `workflow-definition`: workflow JSON shape, validation rules, save / load / validate API.
- `workflow-runs`: starting a run, execution order, per-node status, Condition branching, failures.
- `ad-campaigns`: creating campaigns through the ads provider (always PAUSED, budget cap) and reading metrics.
- `video-generation`: async video jobs, webhook result, idempotency, timeout.
- `workflow-editor`: the web UI to build, save, load and run a workflow and see node statuses.

### Modified Capabilities
(none — there are no existing specs)

## Impact

- New folders: `server/` (Node 22 + TypeScript + Express + Prisma + PostgreSQL) and `web/`
  (React + Vite + @xyflow/react). Each has its own `package.json` with `typecheck`, `lint`, `build`,
  `test` scripts so the Stop hook can run them.
- New database tables (one Prisma migration, created by the agent with `--create-only`, applied by
  the user).
- `CLAUDE.md` "Commands" table gets filled.
- No real external APIs, no secrets in code. The user writes `server/.env` (`DATABASE_URL`,
  `TEST_DATABASE_URL`).

**Out of scope (later README steps):** structured logs / Runs page (step 7), security locks (step 8),
Supabase + Realtime (step 9), real ad / video APIs, auth, webhook signatures, polling fallback for video,
experiment report UI.
