# Önəmli Konular — nə etdik (qısa)

Məqsəd: BOS.pro işinin iş axınını (ticket → agent → loop → judge → merge) bu layihədə məşq etmək.

## Hissə 1 — Necə işləyirik + backend (hotel layihəsində) ✅ bitdi

Agent ilə iş axını (ticket → agent → Stop hook → judge → merge, worktree, loop, schedule) və backend əsasları. Hamısı bu hotel layihəsində məşq olundu.

| # | Addım | Status |
|---|---|---|
| Hazırlıq | `CLAUDE.md`, skills, `/ticket`, `/judge`, `code-reviewer` agenti | ✅ |
| 0 | Alətlər: Codex CLI (Gemini çıxarıldı) | ✅ |
| 0.5 | Test DB: Neon `test` + `.env.test` + `tests/setup-env.ts` (prod-a getməsin deyə kilid) | ✅ |
| 1 | Tək ticket (001: `GET /api/bookings` pagination) | ✅ |
| 2 | Stop hook: agent testlər yaşıl olmadan "bitdi" deyə bilmir (ticket 002-də canlı) | ✅ |
| 3 | Judge (Claude + Codex) + squash merge | ✅ |
| 4 | Paralel: 2 worktree, 2 agent, 2 test DB (003 + 004) — bax `paralel-agent.md` | ✅ |
| 5 | Gecə: `/loop` ✅ · gecə qaçışı ✅ (005 + 006 merge) · `/schedule` buludda ✅ (`ticket-summary-test`) | ✅ |
| 5.5 | [Agent xərci və kontekst (token, sonsuz loop limiti, kontekst sıxılması)](5.5-token-istifadesi.md) | ✅ |
| **6** | [**Backend əsasları**](6-backend.md) (bu layihənin kodu üzərində): 6.1 bir sorğunun yolu (Express → router → zod → service → Prisma → Postgres) ✅ · 6.2 Postgres + Prisma (schema, migration, EXCLUDE) ✅ · 6.3 transaction ✅ · 6.4 webhooks + outbox + retry + idempotency ✅ | ✅ |
| 6.5 | [**Supabase**](6-backend.md#65--supabase) (elanda var): Postgres + Auth + RLS + Realtime + Storage + Edge Functions, Neon + Prisma ilə fərqi (praktik məşq → addım 8-də) | ✅ |

## Hissə 2 — Məhsul: Marketing OS (nə qururuq)

Bunlar ayrı layihələr deyil, **eyni məhsulun hissələridir**: istifadəçi workflow çəkir (React Flow) → backend işə salır → video API (9) və reklam API (7.1) çağırılır → metriklər gəlir, CPA hesablanır (7) → Condition qərar verir → hər addım log olunur (10), agent açarlara toxunmur (11). Mini Marketing OS (8) bunun kiçik modelidir, Final (12) isə onun tam halıdır.

| # | Addım | Status |
|---|---|---|
| 7 | [**Marketing domeni**](7-marketing.md): terminlər (CPA, CTR, CPC, CPM, CR, ROAS, LTV), A/B test, dövr "hipotez → işə salma → metrik → yeni eksperiment" | ✅ |
| 7.1 | **Reklam API-ləri** (kodsuz, struktur): Meta Marketing API + Google Ads API — kampaniya → reklam seti → reklam; OAuth ilə hesab bağlamaq; metrik çəkmək — [7.1-reklam-api.md](7.1-reklam-api.md) | ✅ |
| 7.2 | 🔴 [**Vizual workflow builder: React Flow (xyflow)**](7.2-react-flow.md) — node, əlaqə, drag & drop (elanda: "визуальный конструктор воркфлоу") | ✅ |
| **8** | [**Mini Marketing OS**](8-mini-marketing-os.md): **OpenSpec** ilə spec (proposal → tasks) → data modeli → **workflow redaktoru** → paralel ticket-lər | ✅ |
| 9 | [**Video OS əsasları**](9-video-os.md): asinxron AI video API-ləri (Runway, Kling, Veo: sorğu → webhook/polling ilə nəticə) + **Remotion** (React ilə video) | ✅ |
| 10 | [**Agent observability**](10-agent-observability.md): hər agent qaçışının log-u (kim, nə etdi, niyə uğursuz oldu) — BOS.pro-da "Agent Insights" | ✅ |
| 11 | [**Təhlükəsizlik qaydası**](11-tehlukesizlik.md) `CLAUDE.md`-yə: agent prod DB-yə və `.env`/açarlara toxunmur (qayda + kilid + izolyasiya) | ✅ |
| **12** | [**Final**](12-final.md): hamısı bir proyektdə (OpenSpec + React Flow + Video OS + observability + təhlükəsizlik) + **Supabase** | ✅ |

### 8–12 bir layihədə: Mini Marketing OS

8–12 ayrı-ayrı iş deyil. Hamısı **bir kiçik layihədə** (Mini Marketing OS) bir-birinin ardınca, rf-playground kimi hər dəfə bir hissə əlavə olunaraq qurulur:

| Layihənin addımı | Nə edirik | Cədvəldəki hansı sətri örtür |
|---|---|---|
| 1. Spec | OpenSpec ilə proposal → design → tasks → ticket-lər (kod yox) | **8** |
| 2. Data + workflow | `projects → experiments → variants → metrics` cədvəlləri; workflow JSON-u Postgres-də (jsonb), zod ilə yoxlanır | **8** (+ 6, 7) |
| 3. Redaktor | rf-playground-un 5 kutusu `web/`-ə köçür, Save → API | **8** (+ 7.2) |
| 4. Run backend-də | topological sıra, hər kutunun statusu DB-də (pending → running → done / failed) | **8** (+ 6.3, 6.4) |
| 5. Video kutusu | fake video API: sorğu → bir az sonra webhook ilə "hazırdır" | **9** |
| 6. Campaign kutusu | fake reklam API: kampaniya PAUSED yaranır, gündəlik metrik gəlir, CPA hesablanır → Condition qərar verir | **8** (+ 7, 7.1) |
| 7. Log-lar | hər agent / kutu qaçışı üçün: kim, nə etdi, nə qədər çəkdi, niyə uğursuz oldu | **10** |
| 8. Təhlükəsizlik | `CLAUDE.md` qaydaları + agent `.env`-i və prod DB-ni görmür | **11** |
| 9. Supabase | DB Supabase-ə köçür, connection string-i **özün** `.env`-ə yazırsan | **12** |

Hamısı bitəndə əlində **bir layihə** olur və 7–12-nin hamısı orada işləyir. **Final (12) = bu layihənin tam halı.** Real API yoxdur, hamısı fake: məqsəd məntiqi görməkdir.

**Sıra:** Hissə 1 ✅ → Hissə 2 ✅ (plan hazırdır; Mini Marketing OS işə başlayandan sonra, addım-addım).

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
- **Loop** = eyni tapşırıq taymerlə təkrar (sessiya açıq olmalıdır); dayandırmaq: agentə "dayandır" de və ya sessiyanı bağla.
- **Gecə qaçışı** = bir uzun tapşırıq (setup → implement → judge → `NIGHT-REPORT.md`) + Auto rejim + yuxu rejimi "Never". Səhər: hesabatı oxu → qərar → commit/merge sən edirsən.
- Agent fonda öz testini işlədəndə hook da test işlədir → eyni DB-də toqquşurlar.
- **`/schedule`** = agent **buludda** (Anthropic serveri) işləyir, kodu GitHub-dan klonlayır, kompüter bağlı ola bilər. Nəticə: claude.ai/code/routines. Lazımdır: GitHub bağlantısı + **Claude GitHub App** (yalnız lazım olan repo-ya, "All repositories" yox).
- Buludda `.env.test` yoxdur → DB testləri işləmir (təhlükəsizlik üçün düzgündür). Lazım olsa: bulud mühitinə ayrıca Neon test branch-i, prod heç vaxt.
- Bulud agenti branch/commit/push/PR edə bilər; worktree lazım deyil (hər qaçış öz təmiz kopyasıdır). Qayda eyni: `main`-ə push yox, merge-i insan edir.
- Bulud tapşırığına minimum icazə ver: oxu işi üçün yalnız Read/Glob/Grep, connector-lar (Gmail və s.) söndürülü.

## Qalıqlar

- ~~Köhnə `agent/webhook` branch-i (lokal + GitHub)~~ ✅ silindi
- Follow-up: GET /api/bookings auth-suz, email-ləri göstərir
- ~~error-handler 500-də `err.message` client-ə gedir~~ ✅ ticket 005 (merge)
- Flaky test "POST /api/bookings handles idempotent replay and conflicts" → ticket 006 (gecə qaçışı gedir)
- Follow-up: MCP xəta yolu (`toMcpErrorResponse`) də `error.message` qaytarır
- Follow-up: eyni test DB-də iki `npm test` üst-üstə düşəndə testlər sınır → kilid lazımdır
- `npm audit`: 8 zəiflik
- Follow-up (6.4): webhook retry yalnız server açılanda işləyir — periodik worker yoxdur
- Follow-up (6.4): receiver dedupe RAM-da; çox instance üçün `FOR UPDATE SKIP LOCKED`
- Follow-up (6.1): `booking.service.ts`-də `any` (`lockedRooms`, `catch`)

## Büyük resim: ne öğrendik, ne kaldı

### 1. İki farklı şey öğreniyorduk

| | Ne | Nerede | Durum |
|---|---|---|---|
| **A) NASIL çalışılır** | ticket, agent, Stop hook, judge, worktree, loop, schedule, token, backend | Hissə 1 (hotel projesi, 0–6.5) | ✅ anlaşıldı |
| **B) NE yapılır** (ürün) | marketing terimleri, reklam API'leri, React Flow, video, observability | Hissə 2 (7–12) | ✅ 7–7.2 öğrenildi, 8–12 tek proje olarak planlandı |

Hotel projesi A'nın pratiğiydi, o iş bitti. Ürünle (B) ilgisi yok, sadece çalışma yöntemini öğrettiği için seçtik.

### 2. B'deki parçalar nasıl birleşiyor?

Marketing OS'ta bir kullanıcının yaptığı tek bir akış şöyle:

```
Kullanıcı ekranda workflow çizer           ← React Flow (7.2)
  Start → Audience → Video → Campaign → Condition
        │
        ▼  "Run"
Backend sırayla çalıştırır                 ← backend bilgisi (6)
  ├─ Video kutusu  → AI video API'si        ← Video OS (9)
  ├─ Campaign kutusu → Meta/Google API      ← Reklam API (7.1)
  └─ birkaç gün sonra metrikler gelir
        │
        ▼
CPA hesaplanır, Condition karar verir      ← Marketing terimleri (7)
  "CPA < $20?" → yes: büyüt / no: yeni video dene
        │
        ▼
Her agent adımı log'lanır                  ← Observability (10)
Agent asla .env ve prod DB görmez          ← Güvenlik (11)
```

Yani CPA, React Flow, video API, reklam API hepsi **tek bir makinenin dişlileri**. Mini Marketing OS (8) bu makinenin küçük bir kopyası. Final (12) ise 8'in tamamlanmış hâli.

### 3. Plan: hepsi tek bir küçük projede

8, 9, 10, 11 ve 12 ayrı projeler değil, **tek proje: Mini Marketing OS**. rf-playground'da olduğu gibi, her seferinde tek bir parça eklenir:

1. Boş proje + workflow'u DB'ye kaydetmek
2. React Flow editörü (playground'dan taşınır)
3. Run backend'de çalışsın, her kutunun durumu DB'de
4. Sahte video API (9)
5. Sahte reklam API + metrikler + CPA (7, 7.1)
6. Log'lar (10) + güvenlik kuralları (11)

Gerçek API yok, hepsi sahte (fake). Amaç mantığı görmek.
