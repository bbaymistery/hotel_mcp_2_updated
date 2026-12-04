# 13 — Final: hamısı bir yerdə (Marketing OS simulyasiyası + Supabase)

[← README-yə qayıt](README.md) · [← 11 — Təhlükəsizlik](11-tehlukesizlik.md)

**Nədir:** 7.2, 8, 9, 10 və 11-də öyrəndiklərini **bir proyektdə** birləşdirmək və **Supabase-ə** qoşmaq. Real reklam və video API-ləri yoxdur, hamısı fake adapter ilə **simulyasiyadır**. İşdəki gün də belə keçəcək: spec yazılır, ticket-lərə bölünür, agentlər yazır, sən yoxlayırsan.

## 1. Nə birləşir
| Hissə | Haradan gəlir | Final-da |
|---|---|---|
| Workflow redaktoru (React Flow) | 7.2 rf-playground | `web/`: node-lar, edge-lər, save/load DB-yə |
| OpenSpec + ticket-lər | 8 | `openspec/` + `tickets/` |
| Data modeli (projects → experiments → variants → metrics) | 7 + 8 | Supabase Postgres, Prisma |
| Run engine (topoloji sıra, node statusu) | 7.2 + 8 | backend, `workflow_runs` / `node_runs` |
| Video OS (asinxron job + webhook) | 9 | FakeVideoProvider → `/webhooks/video` |
| Fake reklam API + metriklər | 7.1 | FakeAdsProvider: kampaniya PAUSED, gündəlik fake metriklər |
| Observability | 10 | "Runs" səhifəsi, strukturlu log |
| Təhlükəsizlik | 11 | `CLAUDE.md` qaydaları + deny + test DB guard |
| Supabase | 6.5 | Postgres + **Realtime** (node statusları ekranda canlı dəyişir) |

## 2. Başlamazdan əvvəl (sən edirsən)
1. Desktop-da `marketing-os-sim` qovluğunu yarat, `git init` et və VS Code-da aç.
2. Supabase-də **2 layihə** yarat: `marketing-os-dev` və `marketing-os-test`.
3. `.env` faylını **özün** yaz (agent oxumur). Dəyərləri Supabase panelindən götür, dəqiq yeri panelin "Connect" bölməsində göstərilir:
   - `DATABASE_URL`, `DIRECT_URL`: Prisma üçün (dev layihəsi)
   - `TEST_DATABASE_URL`: test layihəsi
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: brauzer üçün (Realtime)
   - `service_role` açarını **heç yerə yazma**.

## 3. Mərhələlər (hər mərhələdən sonra agent dayanır, sən təsdiq edirsən)
| # | Mərhələ | Nəticə |
|---|---|---|
| A | Spec: OpenSpec init, proposal/design/tasks, ticket-lər, `CLAUDE.md`, təhlükəsizlik kilidləri | Fayllar, **kod yox** |
| B | Skelet: `server/` + `web/`, Prisma schema, ilk migration (dev DB-yə **sən** tətbiq edirsən) | Boş, işləyən app |
| C | Workflow redaktoru + save/load + zod validasiya | Ekranda qur, DB-də saxla |
| D | Run engine + FakeAds + FakeVideo + webhook + Realtime | "Run" bas, node-lar canlı yaşıllaşır |
| E | Observability: Runs səhifəsi + statistika | Hansı node sındı, niyə |
| F | Eksperiment hesabatı: CTR, CPC, CPA, ROAS və A/B müqayisəsi | 7-dəki düsturlar ekranda |

İstəsən, C–F mərhələlərini **paralel worktree-lərdə** işlədə bilərsən (8.4). Belə etsən, iş axını da məşq olunur.

## 4. Master prompt — yeni pəncərədə, `marketing-os-sim` qovluğunda

````text
Context: I'm an AI Developer at a company building "Marketing OS" + "Video OS" (TypeScript/Node, React,
PostgreSQL/Supabase, webhooks, React Flow workflow builder, AI agents). I want one learning project that
simulates the whole thing end to end, with NO real ad or video APIs (fake adapters only), connected to
Supabase. This repo is empty. I already created `.env` myself; you must NEVER read, print or edit `.env*`.

Product:
- Data: projects → experiments (A/B) → variants → daily metrics (impressions, clicks, conversions,
  spend_cents, revenue_cents). Money is integer cents. CTR/CPC/CPA/ROAS are computed, never stored.
- Workflow editor (React + Vite + @xyflow/react, TypeScript strict): nodes Start, Audience,
  Video creative, Campaign (always PAUSED, daily budget cap in code), Wait, Fetch metrics,
  Condition "CPA < X?" (yes/no). Workflow JSON saved in Postgres (jsonb), validated with zod
  (no cycles, no unconnected nodes, exactly one Start).
- Run engine (backend): topological order; per-node status pending/running/waiting/done/failed in
  `workflow_runs` and `node_runs`; retries with backoff; external calls never inside a DB transaction.
- FakeAdsProvider: createCampaign (PAUSED), getDailyMetrics (random but deterministic by seed).
- FakeVideoProvider: startJob → returns job id; a few seconds later POSTs to our /webhooks/video;
  the endpoint is zod-validated and idempotent; polling fallback + timeout → failed. Table `video_jobs`.
- Live status: the web app subscribes to `node_runs` changes with Supabase Realtime (anon key only,
  RLS enabled with a read-only policy suitable for this demo; never use the service_role key).
- Observability: structured JSON logs with run_id; "Runs" page with node timeline; stats endpoint
  (success rate, avg duration per node type, retries per provider). Never log secrets.
- Experiment report page: CTR, CPC, CPA, ROAS per variant and a simple A/B comparison
  (two-proportion z-test on conversion rate, show p-value and "not significant" when p ≥ 0.05).
- Stack: `server/` Node 22 + TypeScript + Express + Prisma (Postgres on Supabase, DATABASE_URL and
  DIRECT_URL from env); `web/` React + Vite. Vitest. npm. No `any`, no `@ts-ignore`.

Work in phases and STOP after each phase so I can review:
A) Spec only: check the current OpenSpec CLI (`npx @fission-ai/openspec@latest --help`, don't guess),
   init it, write proposal/design/tasks, split into small tickets in `tickets/NNN-<slug>.md`
   (Given/When/Then with test file names; mark which can run in parallel). Write CLAUDE.md with stack,
   commands and security rules (no `.env` access, no production DB, tests only on TEST_DATABASE_URL with
   a guard that refuses otherwise, no `prisma migrate deploy`, no service_role key, campaigns only
   PAUSED, no commit/push/merge, no secrets in logs). Add matching deny rules in the PROJECT
   `.claude/settings.json` (check current Claude Code docs for syntax). No application code.
B) Skeleton: server + web + Prisma schema + first migration created with `prisma migrate dev
   --create-only`. Tell me the command to apply it; I run it myself.
C) Workflow editor + save/load API + zod validation + tests.
D) Run engine + fake providers + video webhook + Realtime live status + tests.
E) Observability (Runs page, stats) + tests.
F) Experiment report + tests.

Comments: simple English, explain WHY for the important parts (idempotency, outbox/after-commit,
topological order, RLS, Realtime), skip obvious code.
Before saying a phase is done: run typecheck, lint, build and tests and show the result.
At the end of each phase: list changed files and what I should look at.
````

## 5. Sınaq ssenarisi (hamısı işləyəndə)
1. Redaktorda axın qur: Start → Audience → Video creative → Campaign → Wait → Fetch metrics → CPA < 2000?
2. **Save** et və Supabase panelində `workflows` cədvəlində jsonb-ni gör.
3. **Run** bas. Node-lar bir-bir yaşıllaşır, Video node bir neçə saniyə `waiting` qalır (webhook gözləyir).
4. **Runs** səhifəsində timeline-ı aç. Fake video-nu qəsdən sındır (məsələn, fail flag ilə), sonra retry və `failed` statusunu gör.
5. Eksperiment səhifəsində A/B nəticəsinə və p-value-yə bax.

## Yadda saxla
- Final = **işdəki məhsulun kiçik modeli**. Hər hissəsini əvvəlki addımlarda ayrıca öyrəndin.
- Açarları **sən** yazırsan, migration-ı **sən** tətbiq edirsən, merge-i **sən** edirsən. Agent qalanını edir.
