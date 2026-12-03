# Önəmli Konular — nə etdik (qısa)

Məqsəd: BOS.pro işinin iş axınını (ticket → agent → loop → judge → merge) bu layihədə məşq etmək.

## Yol xəritəsi

| # | Addım | Status |
|---|---|---|
| Hazırlıq | `CLAUDE.md`, skills, `/ticket`, `/judge`, `code-reviewer` agenti | ✅ |
| 0 | Alətlər: Codex CLI (Gemini çıxarıldı) | ✅ |
| 0.5 | Test DB: Neon `test` + `.env.test` + `tests/setup-env.ts` (prod-a getməsin deyə kilid) | ✅ |
| 1 | Tək ticket (001: `GET /api/bookings` pagination) | ✅ |
| 2 | Stop hook: agent testlər yaşıl olmadan "bitdi" deyə bilmir (ticket 002-də canlı) | ✅ |
| 3 | Judge (Claude + Codex) + squash merge | ✅ |
| 4 | Paralel: 2 worktree, 2 agent, 2 test DB (003 + 004) — bax `paralel-agent.md` | ✅ |
| **5** | **Gecə: `/loop`, `/schedule`** | ⏳ **növbəti** |
| 6 | Backend əsasları: Node/Express, Postgres/Prisma, transaction, webhooks + outbox (bu layihənin kodu üzərində) | ⏳ |
| 7 | Marketing domeni: CPA, A/B test, eksperiment dövrü | ⏳ |
| 8 | Mini Marketing OS: spec-first → data modeli → paralel ticket-lər | ⏳ |

## Bir ticket-in tam yolu (ticket 002 nümunəsi)

1. **Əsas pəncərə (`main`):** `/ticket <istək>` → `tickets/NNN-*.md` yaranır.
2. **Oxu, 4 sual:** scope təhlükəsizdir? testlər bəs edir? davranış dəyişir? bunu istəyirəm?
3. **Commit + push** (`main`). Kart `main`-ə düşür.
4. **Worktree aç:**
   ```powershell
   git worktree add ../<qovluq> -b agent/<slug>
   Copy-Item .env.test ../<qovluq>/
   code ../<qovluq>
   ```
5. **Worktree terminalı:** `npm install` + `npm ci --prefix client`
6. **Worktree Claude:** `Implement tickets/NNN-*.md` → Stop hook avtomatik yoxlayır.
7. **`/judge`** → tapıntıları oxu → lazım olanları düzəlt (hook yenə işləyir).
8. **Commit → push → PR → Squash and merge → Delete branch.**
9. **Təmizlik (əsas pəncərə):**
   ```powershell
   git worktree remove ../<qovluq>
   git branch -D agent/<slug>
   git pull
   git fetch --prune
   ```

## Stop hook loop (qısa)

- Agent kodu dəyişir → `mark-dirty.mjs` marker yaradır (`.claude/.needs-verify` = "yoxlamaq lazımdır").
- Agent dayanmaq istəyir → `verify.mjs`: marker yoxdursa dərhal dayanır; varsa typecheck → client typecheck → build → test.
- Qırmızı → agent dayanmır, düzəldir (max 3 cəhd). 3-dən sonra: "Human review needed".
- Yaşıl → marker silinir, agent dayanır.
- **Verified ticket = hook yaşıl + judge APPROVE.**

## Öyrəndiyimiz dərslər

- Ticket-ləri **əvvəlcə `main`-də** yaz → paralel işdə nömrələr toqquşmur.
- "Optional" maddə olmur: ya Scope-dadır, ya Follow-ups-da.
- Yeni worktree-yə ignored fayllar düşmür: `.env.test`, `node_modules`, `client/node_modules`, `dist`.
- Squash-dan sonra lokal branch `-D` ilə silinir (git onu "merge olunmamış" sayır).
- Worktree qovluğu silinmirsə: o pəncərəni bağla (fayllar kilidlidir).
- `which codex` Windows/Volta-da yalan deyir → `codex --version` istifadə et.
- Judge tapıntısını indi düzəltmirsənsə → PR təsvirinə / Follow-ups-a yaz, unudulmasın.
- Paralel ticket-lər eyni fayla toxunmamalıdır; hər worktree-yə ayrıca test DB (Neon `test`, `test-2`).
- **Mutation test:** kodu qəsdən sındır → test qırmızı olmalıdır → kodu geri qaytar. Testin həqiqətən qoruduğunu sübut edir.
- **Flaky test:** bəzən sınan test. Qeyd et, ayrıca ticket aç.
- `git worktree remove --force`-dan əvvəl həmişə `git status` — merge olunmamış işi birdəfəlik silir.
- VS Code-da açıq `.env` tab-ı agentə avtomatik qoşulur → göndərməzdən əvvəl bağla.

## Qalıqlar

- Köhnə `agent/webhook` branch-i (lokal + GitHub)
- Follow-up: GET /api/bookings auth-suz, email-ləri göstərir
- Follow-up: error-handler 500-də `err.message` client-ə gedir
- Follow-up: flaky test "POST /api/bookings handles idempotent replay and conflicts"
- `npm audit`: 8 zəiflik
