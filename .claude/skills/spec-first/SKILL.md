---
name: spec-first
description: How to write a spec before code for a new feature or behavior change in this project. Use when the user asks for a spec, a proposal, or a design before implementation, or when a ticket is too big to start coding directly.
---

# Spec First (hotel-booking)

Small fixes and refactors can go straight to a ticket. Use a spec when a change adds behavior, touches the database schema, or spans several layers.

## Write the spec
Create `docs/specs/<feature>.md` with:
1. **Goal** — what changes for the user or system, and why.
2. **Scope / non-goals** — what is in, what is explicitly out.
3. **Data model** — new or changed tables and columns, constraints, migration needed.
4. **API / MCP changes** — routes, tool names, input schemas, responses, errors.
5. **Business rules** — validation, edge cases (dates, capacity, overlaps, money).
6. **Acceptance criteria** — Given / When / Then, each mapped to a test file.
7. **Risks** — concurrency, security, backwards compatibility.

Then stop and wait for the user's approval. Do not write code before approval.

## After approval
- Split the spec into tickets in `tickets/` (each one small enough for one agent session).
- Follow the spec; do not add features or silently change decisions. If the spec turns out wrong, say so and propose an update.

## Security points to cover in every spec
Input validation, SQL injection (raw queries), secrets in code or logs, error messages that leak internals, invalid booking data, unauthorized operations (note: `/mcp` currently has no auth).
