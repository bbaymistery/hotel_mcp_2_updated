---
name: spec-first
description: How to write a spec (OpenSpec change) before code in Mini Marketing OS. Use when the user asks for a spec, a proposal or a design, or when a ticket is too big to start coding directly.
---

# Spec First (Mini Marketing OS, OpenSpec)

Small fixes can go straight to a ticket. Write a spec when a change adds behavior, touches the database schema, or spans several layers.

## Before writing
Check how the current OpenSpec CLI works (`npx @fission-ai/openspec@latest --help`). Do not guess commands; if something is unclear, ask.

## Write the change (in `openspec/changes/<id>/`)
1. **proposal.md** — why and what: problem, goal, in scope, out of scope.
2. **design.md** — how: tables and fields, workflow JSON shape, run engine, API endpoints, errors.
3. **tasks.md** — small steps, each one small enough for one ticket.
4. **specs/** — behavior rules as Given / When / Then.

Then stop and wait for the user's approval. Do not write code before approval.

## After approval
- Split tasks into tickets in `tickets/NNN-<slug>.md` (use `tickets/TEMPLATE.md`): 1–3 files of production code plus tests.
- Mark which tickets can run in parallel (they must not touch the same files) and the order.
- Follow the spec; do not add features or silently change decisions. If the spec turns out wrong, say so and propose an update.

## Cover in every spec
Input validation (zod), money in integer cents, secrets never in code or logs, error messages that leak internals, what happens when an external (fake) API fails or is slow.
