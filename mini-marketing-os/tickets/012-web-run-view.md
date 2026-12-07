# 012 — Web run view: Run button + live node status

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/workflow-editor (Run and watch status) · design D10 · tasks group 12
**Branch / worktree:** agent/mmo-012-web-run-view
**Wave:** 5 (parallel with 010) · **Depends on:** 009, 011

## Goal
Click Run and watch every node change color as the backend runs it.

## Scope
- Files: `web/src/RunStatus.tsx` (polling hook + status colors), small additions in `web/src/api.ts`
  and `web/src/App.tsx` (Run button). These files belong to 011, so 012 starts after 011 is merged.
- `POST /api/workflows/:id/runs`, then poll `GET /api/runs/:id` every 1 s; stop on `DONE` / `FAILED`
  and on unmount. Colors for `PENDING`, `RUNNING`, `WAITING`, `DONE`, `FAILED`, `SKIPPED`; show
  `error_code` on failed nodes.
- Out of scope: Supabase Realtime (README step 9), logs page (step 7).

## Acceptance criteria
- [ ] `npm run typecheck --prefix web`, `npm run lint --prefix web`, `npm run build --prefix web` pass
- [ ] Manual: Run a saved valid workflow → colors change, polling stops at the end (no requests in the Network tab after `DONE`) (note in PR)
- [ ] Manual: with 010 merged, the Video node shows `WAITING` and then `DONE` (note in PR)

## Verify
- `npm run typecheck --prefix web` · `npm run lint --prefix web` · `npm run build --prefix web`

## Follow-ups
