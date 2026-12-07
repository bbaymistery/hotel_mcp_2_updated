# 005 — Workflow JSON schema + graph rules (pure)

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/workflow-definition · design D3 · tasks group 5
**Branch / worktree:** agent/mmo-005-workflow-schema
**Wave:** 2 (parallel with 003, 004, 006) · **Depends on:** 001

## Goal
The server's single source of truth for what a valid workflow is.

## Scope
- Files: `server/src/workflow/workflow.schema.ts`, `server/src/workflow/validate-graph.ts`,
  `server/tests/unit/workflow-schema.test.ts`, `server/tests/unit/validate-graph.test.ts`
- zod schema (strict) for version 1, per-type node data, limits (design D3). Export inferred types.
- `validateGraph(graph)` → `GraphError[]` with codes `START_COUNT`, `START_HAS_INCOMING`,
  `UNKNOWN_NODE`, `DUPLICATE_ID`, `CYCLE`, `UNREACHABLE`, `BAD_HANDLE`, each with node/edge id. Report
  ALL errors, not just the first. Also export `topologicalOrder(graph)` (used by 009).
- You may read `../rf-playground/src/graph.ts` for ideas (it lives in the parent repo); do not import it.
- Out of scope: API, DB.

## Acceptance criteria (each one has a test)
- [ ] Given a campaign with `dailyBudgetCents: 500000`, when parsed, then zod fails → `server/tests/unit/workflow-schema.test.ts`
- [ ] Given a node of type `email`, when parsed, then zod fails → `server/tests/unit/workflow-schema.test.ts`
- [ ] Given audience `ageMin: 40, ageMax: 20`, when parsed, then zod fails → `server/tests/unit/workflow-schema.test.ts`
- [ ] Given A → B → A, when validated, then an error `CYCLE` is returned → `server/tests/unit/validate-graph.test.ts`
- [ ] Given a node with no edges, when validated, then `UNREACHABLE` names that node → `server/tests/unit/validate-graph.test.ts`
- [ ] Given two Start nodes, when validated, then `START_COUNT` → `server/tests/unit/validate-graph.test.ts`
- [ ] Given a condition edge without handle, or two `yes` edges, when validated, then `BAD_HANDLE` → `server/tests/unit/validate-graph.test.ts`
- [ ] Given Start → Audience → Video → Campaign → Condition (yes/no), when validated, then no errors and `topologicalOrder` starts with Start → `server/tests/unit/validate-graph.test.ts`

## Verify
- `npx vitest run tests/unit/workflow-schema.test.ts tests/unit/validate-graph.test.ts` (in `server/`)

## Follow-ups
- The schema is strict, so raw React Flow state is rejected (400). Ticket 011 (web) must map the editor
  state to the D3 shape before saving: keep only `id`, `type`, `position`, `data` on nodes and `id`,
  `source`, `target`, `sourceHandle` on edges; drop `sourceHandle` when it is `null`. React Flow adds
  e.g. `targetHandle: null`, `measured`, `selected`, `dragging`, `width`/`height` on nodes and
  `type`/`animated` on edges. (Alternative: accept `sourceHandle: null` in the schema = spec change.)
