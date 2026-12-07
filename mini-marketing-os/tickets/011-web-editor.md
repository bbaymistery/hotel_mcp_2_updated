# 011 — Web editor: nodes, toolbar, save / load / validate

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/workflow-editor · design D3, D10 · tasks group 11
**Branch / worktree:** agent/mmo-011-web-editor
**Wave:** 3 (parallel with 007, 008) · **Depends on:** 002 (API contract from design D7; manual check needs 008 merged)

## Goal
Build a workflow visually and save it through the API.

## Scope
- Files: `web/src/App.tsx`, `web/src/api.ts`, `web/src/nodes/*.tsx` (copy and adapt the 5 node
  components from `../rf-playground/src/` in the parent repo; data field names must match design D3:
  `dailyBudgetCents`, `maxCpaCents`, `ageMin`, `ageMax`, `country`, `prompt`)
- Toolbar to add each node type; Condition has `yes` / `no` source handles (ids `yes`, `no`).
- Save (create, then PUT), Load by id, Validate button → `POST /api/workflows/validate`. Show server
  errors in a side panel and highlight the nodes they name. No client-side copy of graph rules.
- Project id: create a default project on first save via `POST /api/projects` and keep its id in
  `localStorage`.
- TypeScript strict, no `any`. No new libraries.
- Out of scope: Run button and status (012).

## Acceptance criteria
- [ ] `npm run typecheck --prefix web`, `npm run lint --prefix web`, `npm run build --prefix web` pass
- [ ] Manual (with 008 merged, both dev servers running): add 5 nodes, connect, Save, reload page, Load → same graph (note in PR)
- [ ] Manual: an unconnected node → Validate shows `UNREACHABLE` and the node is highlighted (note in PR)

## Verify
- `npm run typecheck --prefix web` · `npm run lint --prefix web` · `npm run build --prefix web`

## Follow-ups
- Add a web test runner (Vitest + Testing Library) later.
