---
name: mcp-server-engineering
description: Rules for changing this project's MCP server. Use when adding or editing an MCP tool (src/tools/), tool schemas or descriptions, the stdio entry (src/index.ts), or the Streamable HTTP /mcp endpoint (src/api/app.ts).
---

# MCP Server Engineering (hotel-booking)

## Where things are
- `src/server.ts` — `createHotelBookingMcpServer()` creates the `McpServer` and registers every tool.
- `src/tools/*.tool.ts` — one file per tool, exporting `register<Name>Tool(server, service)`.
- `src/index.ts` — stdio transport. stdout is reserved for JSON-RPC; log only to stderr (`console.error`).
- `src/api/app.ts` — Streamable HTTP transport at `/mcp`, one session per `mcp-session-id`.
- Current tools: `check_availability`, `book_room`.

## Rules
- Use the official `@modelcontextprotocol/sdk` that is installed; check its types before using an API. Never invent SDK methods.
- A tool handler only validates input, calls a service, and formats the result. No database or business logic in `src/tools/`.
- Validate with the zod schema from `src/schemas/` (`...InputShape` for registration, `...InputSchema.parse` inside the handler).
- Descriptions are written for AI agents: say what the tool does, the input format (dates `YYYY-MM-DD`), and what it returns.
- Return results as `content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]`.
- Map errors with `toMcpErrorResponse` from `src/errors/app-error.ts`; never throw raw errors to the client.

## Adding a tool (checklist)
1. Input schema in `src/schemas/`.
2. Business logic in a service in `src/services/`.
3. `src/tools/<name>.tool.ts` with `register<Name>Tool`.
4. Register it in `src/server.ts`.
5. Test in `tests/mcp/` (and the service in `tests/integration/`).
