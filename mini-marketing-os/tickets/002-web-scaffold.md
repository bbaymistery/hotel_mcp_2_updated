# 002 — Web scaffold (Vite + React + @xyflow/react)

**Type:** chore
**Spec:** openspec/changes/mvp-workflow-engine/ (design D1, D10) · tasks group 2
**Branch / worktree:** agent/mmo-002-web-scaffold
**Wave:** 1 (parallel with 001) · **Depends on:** —

## Goal
Create the `web/` package with all web dependencies installed, so later web tickets only add source files.

## Scope
- Scaffold with `npm create vite@latest web -- --template react-ts` (non-interactive), add `@xyflow/react`.
- `web/vite.config.ts`: proxy `/api` and `/health` → `http://localhost:3001`.
- Scripts: `dev`, `typecheck` (`tsc --noEmit -p` the app tsconfig), `lint`, `build`.
- Replace the Vite demo page with an empty React Flow canvas that renders.
- Out of scope: node components, API calls (011, 012). No web test runner in MVP.

## Acceptance criteria (each one has a check)
- [ ] Given a fresh install, when `npm run typecheck --prefix web`, then it passes
- [ ] Given a fresh install, when `npm run lint --prefix web`, then it passes
- [ ] Given a fresh install, when `npm run build --prefix web`, then it passes
- [ ] Manual: `npm run dev --prefix web` shows an empty canvas with zoom controls (screenshot or note in PR)

## Verify
- `npm run typecheck --prefix web` · `npm run lint --prefix web` · `npm run build --prefix web`

## Follow-ups
