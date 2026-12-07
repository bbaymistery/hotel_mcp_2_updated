# 004 — Computed metrics (pure functions)

**Type:** feature
**Spec:** openspec/changes/mvp-workflow-engine/specs/marketing-experiments (Computed report) · tasks group 4
**Branch / worktree:** agent/mmo-004-computed-metrics
**Wave:** 2 (parallel with 003, 005, 006) · **Depends on:** 001

## Goal
One place that turns raw daily rows into totals and CTR / CPC / CR / CPA / ROAS, used by the report (007)
and the Campaign node (009).

## Scope
- Files: `server/src/domain/metrics.ts`, `server/tests/unit/metrics.test.ts`
- `sumRaw(rows)` → totals; `computeMetrics(totals)` → `{ ctr, cpcCents, cr, cpaCents, roas }`.
- Sum first, then divide. Denominator 0 → `null`. Money results in integer cents (`Math.round`);
  ratios as numbers. No DB.
- Out of scope: API, storage.

## Acceptance criteria (each one has a test)
- [x] Given day 1 (spend 1000, 1 conversion) and day 2 (spend 3000, 3 conversions), when computed, then `cpaCents` is 1000 (not the average of daily CPAs) → `server/tests/unit/metrics.test.ts`
- [x] Given 0 conversions, when computed, then `cpaCents` is `null` and nothing throws → `server/tests/unit/metrics.test.ts`
- [x] Given 0 impressions / 0 clicks / 0 spend, when computed, then `ctr`, `cpcCents`/`cr`, `roas` are `null` → `server/tests/unit/metrics.test.ts`
- [x] Given spend 1000 and 3 conversions, when computed, then `cpaCents` is an integer (333) → `server/tests/unit/metrics.test.ts`

## Verify
- `npx vitest run tests/unit/metrics.test.ts` (in `server/`)

## Follow-ups
