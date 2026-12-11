# Mini Marketing OS

İşdəki "Marketing OS" məhsulunun **kiçik modeli**. Önəmli Konular-dakı 8–12 addımlarının hamısı bu bir layihədə qurulur.
rf-playground **öyrənmək** üçün idi, bu isə **işin məşqi** üçündür: spec → ticket → agent → Stop hook → judge → merge.

```
İstifadəçi workflow çəkir (React Flow)
  Start → Audience → Video → Campaign → Condition
        │  "Run"
        ▼
Backend sıra ilə işlədir, hər kutunun statusu DB-də
  ├─ Video    → fake video API (webhook ilə "hazırdır")
  └─ Campaign → fake reklam API (PAUSED) → gündəlik metriklər
        ▼
CPA hesablanır → Condition: yes / no
Hər addım log olunur · agent .env və prod DB görmür
```

Real API yoxdur, hamısı **fake**: məqsəd məntiqi görməkdir.

## Addımlar

Hər addım bir neçə **ticket**-dən ibarətdir (`tickets/NNN-*.md`). Spec: `openspec/changes/mvp-workflow-engine/`. Tam sıra: [tickets/ORDER.md](tickets/ORDER.md).

| # | Addım | Ticket-lər (sıra ilə; `+` = paralel) | Nəticə | Önəmli Konular | Status |
|---|---|---|---|---|---|
| 0 | **Project setup** | — | `CLAUDE.md`, `.claude/`, `tickets/TEMPLATE.md`, `.gitignore` | — | ✅ |
| 1 | **Spec** | — | OpenSpec: proposal, design, 6 spec, tasks + 12 ticket (**kod yox**) | 8 | ✅ |
| 2 | **Data + workflow** | **001** server skeleti (+ **002** web skeleti) → **003** DB schema + **004** metriklər + **005** workflow zod → 🧑 sən: `server/.env` + migration → **007** experiments API + **008** workflows API | `projects → experiments → variants → metrics` API, CPA hesabatı; workflow JSON-u Postgres-də (jsonb), zod ilə yoxlanır | 8 (+6, 7) | ✅ |
| 3 | **Redaktor** | **011** web redaktor (002 lazımdır) | rf-playground-un 5 kutusu buraya köçür, Save / Load / Validate → API | 8 (+7.2) | ✅ |
| 4 | **Run backend-də + Campaign** | **006** fake provider-lər ✅ → **009** run engine | Topoloji sıra, hər kutunun statusu DB-də; Campaign: fake reklam API, PAUSED, büdcə limiti, CPA → Condition yes/no | 8 (+6.3, 6.4, 7, 7.1) | ✅ |
| 5 | **Video kutusu** | **010** video webhook | Fake video API: sorğu → `WAITING` → webhook ilə `DONE`; idempotent, timeout | 9 | ⏳ **növbəti** (012 ilə paralel) |
| 6 | **Run ekranda + son yoxlama** | **012** run görünüşü → 🧑 sən: əl ilə tam yoxlama (tasks 13.1) | Run bas → kutular canlı rəng dəyişir | 8 | ⏳ **növbəti** (010 ilə paralel) |
| 7 | Log-lar | yeni spec + ticket-lər (sonra) | Hər qaçış: kim, nə etdi, nə qədər çəkdi, niyə sındı | 10 | ⏳ |
| 8 | Təhlükəsizlik | yeni spec + ticket-lər (sonra) | Qaydalar + deny kilidləri + test DB guard | 11 | ⏳ |
| 9 | Supabase | yeni spec + ticket-lər (sonra) | DB Supabase-ə köçür, Realtime ilə canlı status; `.env`-i **özün** yazırsan | 12 | ⏳ |

### MVP və tam layihə

**MVP** (Minimum Viable Product) = "işləyən ən kiçik versiya": az funksiya, amma başdan sona işləyir.

| Hissə | Addımlar | Nə lazımdır | Bitəndə nə olur |
|---|---|---|---|
| **MVP** | 1–6 | Spec hazırdır; **12 ticket** (001–012) | Workflow çəkirsən → Save → Run → kutular canlı rəng dəyişir; fake video (webhook) və fake kampaniya (PAUSED) işləyir; Condition CPA-ya görə yes / no seçir |
| **Tam layihə** | 7–9 | Hər biri üçün **yeni spec → yeni ticket-lər** (eyni dövr, ikinci tur) | 7: hər qaçışın log-u və "Runs" səhifəsi · 8: təhlükəsizlik qaydaları + kilidlər · 9: DB Supabase-də, Realtime ilə canlı status |

Yəni: **12 ticket merge = MVP hazır**. Sonra 7 → 8 → 9 üçün spec yazırıq.

Qeyd: 006 (provider-lər) yalnız 001-i gözləyir, ona görə 2-ci addımdakı 003/004/005 ilə **paralel** də açıla bilər.

## Bir ticket-in yolu (bu layihədə)

Bu layihənin "main"-i **`mini-marketing-os` branch-idir**. Ticket branch-ləri ondan açılır, PR-lar da ona gedir (`main`-ə yox).

```powershell
# 1. Əsas pəncərə (hotel kökü, branch: mini-marketing-os)
git worktree add ../mmo-001 -b agent/mmo-001-server-scaffold mini-marketing-os
code ../mmo-001/mini-marketing-os          # Claude-u həmişə mini-marketing-os qovluğunda aç
```
2. Worktree pəncərəsində Claude-a: `Implement tickets/001-server-scaffold.md` → Stop hook özü yoxlayır.
3. `/judge` → tapıntıları düzəlt.
4. Commit → push → PR (**base: `mini-marketing-os`**) → Squash and merge → Delete branch.
5. Təmizlik (əsas pəncərə):
```powershell
git worktree remove ../mmo-001
git branch -D agent/mmo-001-server-scaffold
git pull
```
- DB lazım olan ticket-lərdə (007, 008, 009, 010) əvvəlcə `server/.env`-i worktree-yə **özün** köçür.
- Paralel ticket-lər: hər birinə ayrıca worktree (`../mmo-003`, `../mmo-004` …).

## 0-cı addımda nə hazırlandı

| Fayl | Nədir | Haradan |
|---|---|---|
| `CLAUDE.md` | bu layihənin qaydaları (sent, `any` yox, zod, PAUSED, `.env`-ə toxunma, commit yox) | yeni |
| `.claude/settings.json` | iki hook-u qoşur | hotel-dən kopya |
| `.claude/hooks/mark-dirty.mjs` | kod dəyişəndə "yoxlamaq lazımdır" işarəsi qoyur | hotel-dən kopya |
| `.claude/hooks/verify.mjs` | "bitdi"dən əvvəl typecheck → lint → build → test | hotel-dən **uyğunlaşdırılıb**: kökdə, `server/` və `web/`-də `package.json` axtarır, hələ yoxdursa heç nə etmir |
| `.claude/commands/ticket.md` | `/ticket` | hotel-dən kopya |
| `.claude/commands/judge.md` | `/judge` (Claude + Codex) | hotel-dən kopya |
| `.claude/agents/code-reviewer.md` | review agenti | hotel-dən **uyğunlaşdırılıb**: otel qaydaları yerinə marketing qaydaları |
| `.claude/skills/spec-first/` | əvvəl spec, sonra kod | hotel-dən **uyğunlaşdırılıb**: OpenSpec-ə görə |
| `.claude/skills/marketing-domain/` | domen qaydaları: metriklər hesablanır, pul sentlə, PAUSED, workflow qaydaları | **yeni** |
| `tickets/TEMPLATE.md` | ticket şablonu | hotel-dən kopya |
| `.gitignore` | `node_modules`, `.env*`, hook-un müvəqqəti faylları | yeni |

Götürülməyənlər: `booking-backend` və `mcp-server-engineering` skill-ləri, çünki otelə xasdır.

## 1-ci addımda nə hazırlandı ✅

Spec yazıldı, **kod yoxdur**. `npx @fission-ai/openspec@latest init --tools none` (v2.3.0) → `openspec validate` keçdi.

| Fayl / qovluq | Nədir |
|---|---|
| `openspec/config.yaml` | OpenSpec ayarı (`schema: spec-driven`); qalan sətirlər yalnız nümunədir |
| `openspec/specs/` | "Hazırda nə var" — hələ boş; change arxivlənəndə spec-lər bura köçür |
| `openspec/changes/archive/` | Bitmiş change-lər — hələ boş |
| `openspec/changes/mvp-workflow-engine/proposal.md` | **Niyə və nə**: MVP nə qurur, nə qurmur |
| `…/specs/` (6 qovluq) | **Sistem nə etməlidir** (Given/When/Then): `marketing-experiments`, `workflow-definition`, `workflow-runs`, `ad-campaigns`, `video-generation`, `workflow-editor` |
| `…/design.md` | **Necə**: 9 cədvəl, workflow JSON forması, run engine, fake provider-lər, endpoint-lər, qovluq strukturu (`server/`, `web/`), təklif olunan Commands cədvəli |
| `…/tasks.md` | 13 qrup iş siyahısı (hər qrup = bir ticket) |
| `…/.openspec.yaml`, `…/README.md` | Texniki etiket və bir sətirlik təsvir — oxumaq lazım deyil |
| `tickets/001` … `012` | 12 ticket (MVP) |
| `tickets/ORDER.md` | Ticket-lərin sırası və paralel dalğalar |
| `assets/` | Spec-i oxuyanda verdiyim sualların izah şəkilləri |

**Oxuma sırası:** proposal → specs (yuxarıdakı sıra ilə) → design → `tickets/ORDER.md`.

## 2-ci addımda nə hazırlandı ✅

Backend + baza işləyir: data Supabase Postgres-ə yazılır və oxunur.

```
Web (5173) → Server API (Express, 3001) → Prisma → Supabase Postgres
```

| Ticket | PR | Nə verdi | Əsas fayllar |
|---|---|---|---|
| 001 server skeleti | #8 | Express, xəta formatı, bütün router-lər öncədən qeydiyyatda | `server/src/app.ts`, `errors.ts`, `server.ts` |
| 002 web skeleti | #13 | Vite + React + `@xyflow/react`, `/api` proxy | `web/` |
| 003 DB schema | #12 | 9 cədvəl, `init` migration, test DB guard | `server/prisma/`, `tests/helpers/test-db.ts` |
| 004 metriklər | #9 | CTR / CPC / CR / CPA / ROAS hesablanır, saxlanmır; 0 → `null` | `server/src/domain/metrics.ts` |
| 005 workflow zod | #10 | Workflow JSON yoxlaması + qraf qaydaları (`START_COUNT`, `CYCLE`, `UNREACHABLE` …) | `server/src/workflow/` |
| 006 fake provider-lər | #11 | Fake reklam və video API (4-cü addım üçün, öncədən hazır) | `server/src/providers/` |
| 007 experiments API | #17 | project → experiment → variant → gündəlik metrika, hesabat | `experiments.router.ts`, `experiments.service.ts` |
| 008 workflows API | #16 | Workflow-u yoxla / yarat / yüklə / əvəz et (jsonb) | `workflows.router.ts`, `workflows.service.ts` |

**Baza (🧑 sən qurdun):** Supabase `mmo-dev` (`DATABASE_URL`) və `mmo-test-eu` (`TEST_DATABASE_URL`), ikisi də Mumbai, Session pooler. URL-lər yalnız `server/.env`-dədir. Migration hər ikisinə yüklənib.

**Testlər:** 12 fayl, 156 test ✅ (`npm test --prefix server`).

**Yolda öyrəndiklərimiz:**
- Bakıdan Supabase-ə hər sorğu təxminən 300 ms çəkir (region dəyişmək kömək etmədi). Ona görə `resetDb()` bir `TRUNCATE ... CASCADE` ilə işləyir (transaction-sız), test faylları isə bir-bir işləyir (`fileParallelism: false`).
- Paralel worktree-lər eyni test bazasını paylaşanda testlər bir-birini pozur. Gələcəkdə hər worktree üçün ayrıca test DB və ya lokal Postgres lazımdır.
- Supabase-də **Direct** URL IPv6-dır və bizdə işləmir. Həmişə **Session pooler** işlədilir.

## 3-cü addımda nə hazırlandı ✅

| Ticket | PR | Nə verdi |
|---|---|---|
| 011 web redaktor | #14 | rf-playground-un 5 kutusu (Start, Audience, Video, Campaign, Condition), toolbar, Save / Load / Validate → API, server xətaları ekranda |

Diaqram JSON kimi bazaya yazılır və geri oxunur. Səhv qraf (`CYCLE`, `START_COUNT` …) saxlanmır, xəta ekranda göstərilir. **Hələ işə salmaq olmur**, bu 4-cü addımdır (009).

## 4-cü addımda nə hazırlandı ✅

| Ticket | PR | Nə verdi | Əsas fayllar |
|---|---|---|---|
| 006 fake provider-lər | #11 | Fake reklam və video API, "N dəfə sın" seçimi (retry-ı yoxlamaq üçün) | `server/src/providers/` |
| 009 run engine | #18 | Workflow-u işə salır: topoloji sıra, hər kutunun statusu DB-də, 3 retry, Condition yes/no, seçilməyən qol `SKIPPED` | `server/src/runs/run-engine.ts`, `handlers.ts`, `runs.router.ts` |

**Necə işləyir:** `POST /api/workflows/:id/runs` workflow-un surətini (snapshot) götürür və run yaradır. Engine kutuları bir-bir icra edir: `PENDING → RUNNING → DONE / FAILED / SKIPPED`. `GET /api/runs/:id` run-ı və hər kutunun statusunu qaytarır.

**Campaign kutusu:** fake reklam API-də kampaniya həmişə `PAUSED` yaradılır, gündəlik büdcə limiti 100000 sentdir (1000 $), artıq olsa `BUDGET_CAP_EXCEEDED`. CPA hesablanır və Condition yes/no qərarını verir.

**Bir run sınanda:** işləyən kutu `FAILED` olur, gözləyən (`WAITING`) qonşu kutu `FAILED RUN_FAILED` olur, başlamayanlar `SKIPPED` olur. Gec gələn nəticə nəzərə alınmır.

**Testlər:** 174 ✅. Video kutusu hələ stub-dur (dərhal `DONE` olur). Əsl gözləmə və webhook 5-ci addımdadır (010).

## Necə işləyirik

- Bu qovluğu VS Code-da **ayrıca pəncərədə** aç (`code mini-marketing-os`). Hook-lar, `/ticket`, `/judge` və skill-lər yalnız Claude bu qovluqda açılanda bu layihənin ayarları ilə işləyir.
- Bir ticket-in yolu: yuxarıdakı "Bir ticket-in yolu" bölməsi (worktree → agent → Stop hook → `/judge` → PR `mini-marketing-os`-a → merge).
