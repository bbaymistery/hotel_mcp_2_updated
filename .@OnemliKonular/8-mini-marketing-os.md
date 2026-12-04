# 8 — Mini Marketing OS (OpenSpec ilə)

[← README-yə qayıt](README.md) · [← 7.2 — React Flow](7.2-react-flow.md) · [9 — Video OS →](9-video-os.md)

**Nədir:** işdəki iş axınının kiçik məşqi: **əvvəl spec, sonra kod**. Spec-dən kiçik ticket-lər çıxır, onları paralel agentlər worktree-lərdə yazır, merge-dən əvvəl review olunur.
Bu, **ayrıca repo-dur** (`Desktop/mini-marketing-os/`), hotel repo-sunun içində deyil.

## 1. OpenSpec nədir
Kod yazmazdan əvvəl "nə qururuq" sualına cavab verən fayllar toplusu. Agent kodu bu spec-ə baxaraq yazır.

| Fayl | Nə yazılır |
|---|---|
| `proposal.md` | **Niyə** və **nə**: problem, məqsəd, nə daxildir, nə daxil deyil |
| `design.md` | **Necə**: cədvəllər, workflow JSON-u, API endpoint-ləri |
| `tasks.md` | Kiçik addımların siyahısı |
| `specs/` | Davranış qaydaları ("Given/When/Then") |

Axın: **proposal → sən oxuyub təsdiq edirsən → tasks → ticket-lər → agentlər → review → merge → archive**.

## 2. Mini Marketing OS-un tərkibi (kiçik saxla)
- **Data modeli:** `projects → experiments → variants → metrics` (7-də öyrəndik). Metrikada xam rəqəmlər saxlanır (impressions, clicks, conversions, spend sentlə). CTR, CPC, CPA və ROAS hesablanır, DB-də saxlanmır.
- **Workflow redaktoru:** rf-playground-un "əsl" versiyası. Node-lar: Start, Audience, Video creative, Campaign (PAUSED), Condition "CPA < X?".
- **Fərq playground-dan:** workflow JSON-u **Postgres-də (jsonb)** saxlanır, **zod** ilə yoxlanır, "Run" isə **backend-də** işləyir və hər node-un statusu DB-də saxlanır.
- **Real API yoxdur:** reklam və video üçün **fake adapter**-lər işlənir (interface arxasında). Real API-lər sonra qoşulacaq.

## 3. Mərhələlər
| # | Mərhələ | Kim edir |
|---|---|---|
| 8.1 | Repo + OpenSpec init + proposal/design/tasks + ticket-lər + `CLAUDE.md` (**kod yox**) | Agent (aşağıdakı prompt) |
| 8.2 | Spec-i oxu, düzəliş istə, təsdiq et | **Sən** |
| 8.3 | `.claude/` setup-u hotel-dən köçür (Stop hook, `/ticket`, `/judge`, `code-reviewer`) | Sən + agent |
| 8.4 | Ticket-lər paralel worktree-lərdə (README-dəki "Bir ticket-in tam yolu") | Agentlər |
| 8.5 | Supabase layihəsi yarat, connection string-i **özün** `.env`-ə yaz (6.5-in praktikası) | **Sən** |

## 4. Prompt (8.1) — yeni pəncərədə, `mini-marketing-os` qovluğunda

Əvvəlcə: Desktop-da `mini-marketing-os` qovluğunu yarat, içində `git init` et və VS Code-da aç.

````text
Context: I'm starting a new job as an AI Developer on a "Marketing OS" product (TypeScript/Node, React,
PostgreSQL/Supabase, webhooks). The way of working there: spec before code (OpenSpec), then many small
tickets implemented by parallel agents in git worktrees, reviewed before merge. I want to practice this on
a small personal project: "Mini Marketing OS". This repo is empty and new.

The product (keep it small):
- Projects → experiments (A/B tests) → variants → daily metrics (impressions, clicks, conversions,
  spend in integer cents). CTR/CPC/CPA/ROAS are computed, not stored.
- A visual workflow editor (React Flow / @xyflow/react) with nodes: Start, Audience, Video creative,
  Campaign (always created PAUSED), Condition "CPA < X?" (yes/no outputs). The workflow is JSON stored
  in Postgres (jsonb), validated with zod (no cycles, no unconnected nodes).
- "Run" executes on the backend in topological order and stores a status per node (pending/running/
  done/failed). No real ad or video APIs yet: use fake adapters behind an interface.
- Stack: Node 22 + TypeScript + Express + Prisma + Postgres (Supabase later) in `server/`;
  React + Vite + @xyflow/react in `web/`. Vitest for tests. npm.

Task for THIS session: spec only, no application code.
1. Check how the current OpenSpec CLI works (`npx @fission-ai/openspec@latest --help`), then initialize
   OpenSpec in this repo. Do not guess commands; if something is unclear, tell me.
2. Write one OpenSpec change proposal for the MVP: proposal (why/what), design (data model with tables
   and fields, workflow JSON shape, run engine, API endpoints), and tasks.
3. Split the tasks into small tickets in `tickets/NNN-<slug>.md`. Each ticket: goal, scope (1–3 files
   of production code + tests), acceptance criteria as Given/When/Then naming the test file, out of
   scope. Mark which tickets can run in parallel (they must not touch the same files) and the order.
4. Write a short `CLAUDE.md` for this repo: stack, commands, rules (money in integer cents, no `any`,
   zod validation for every endpoint, agents never read `.env` or touch production DB, never commit/push).

Rules:
- Do not write application code, do not install app dependencies, do not commit or push.
- Do not create or read `.env`. I will create the Supabase/Postgres database myself later.
- Keep everything short and readable; simple English.
At the end: list the files you created and the ticket order (which ones are parallel).
````

## 5. Spec-i oxuyanda 4 sual
1. Scope kiçikdir? (MVP-yə lazım olmayan nəsə varmı?)
2. Data modeli 7-dəki ilə uyğundur? Pul sentlədir?
3. Paralel deyilən ticket-lər eyni fayla toxunmur?
4. Hər ticket-in testi adı ilə yazılıb?

## Yadda saxla
- **Spec = agentə verilən tapşırığın müqaviləsi.** Spec pis olsa, agent də pis yazacaq.
- Playground **öyrənmək** üçündür, Mini Marketing OS **işin məşqi** üçündür.
- `.env` və açarları agent heç vaxt görmür, onları sən yazırsan.
