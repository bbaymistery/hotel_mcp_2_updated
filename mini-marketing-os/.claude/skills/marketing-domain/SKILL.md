---
name: marketing-domain
description: Domain rules for Mini Marketing OS (metrics, money, campaigns, workflows). Use when changing metrics, experiments, campaigns, the workflow JSON, the run engine, or the fake ad / video adapters.
---

# Marketing domain rules

## Data model
`projects → experiments → variants → metrics`
- `experiments`: hypothesis, primary metric, status (draft → running → done), decision.
- `variants`: A / B (creative, landing, audience).
- `metrics`: one row per variant per day — `(variant_id, date)` is unique.
  Stores RAW numbers only: impressions, clicks, conversions, spend_cents, revenue_cents.

## Metrics are computed, never stored
- CTR = clicks / impressions · CPC = spend / clicks · CR = conversions / clicks
- CPA = spend / conversions · ROAS = revenue / spend · CPM = spend / impressions × 1000
- Always SUM the raw numbers first, then divide. Never average percentages.
- Guard divide-by-zero: no conversions yet → CPA is null, not an error.

## Money
Integer cents everywhere (5000 = $50.00). No floats. Convert at the edges only (display / external API).

## Campaigns and agents
- A campaign is always created `PAUSED`. Activating it is a human decision.
- Budget limits are enforced in code, not trusted from input.
- Every write to an external system is logged (who, what, why).

## Workflow
- Nodes: start, audience, video, campaign, condition ("CPA < X?" with `yes` / `no` outputs = `sourceHandle`).
- Stored as JSON (jsonb), validated with zod.
- Invalid if: a cycle, an unconnected node, or not exactly one Start.
- Run = topological order from Start; a Condition follows only one branch.
- Every node run has a status in the DB: pending → running → done / failed.

## External APIs
No real ad or video APIs yet. Use fake adapters behind an interface, so real ones can be plugged in later.
Video generation is async: request → later a webhook (or polling) with the result.
