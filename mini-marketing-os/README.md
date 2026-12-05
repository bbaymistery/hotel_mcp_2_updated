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

| # | Addım | Nə edirik | Önəmli Konular | Status |
|---|---|---|---|---|
| 0 | **Project setup** | qovluq, `CLAUDE.md`, `.claude/` (hook, `/ticket`, `/judge`, `code-reviewer`, skill-lər), `tickets/TEMPLATE.md`, `.gitignore` | — | ✅ |
| 1 | Spec | OpenSpec ilə proposal → design → tasks → ticket-lər (**kod yox**) | 8 | ⏳ növbəti |
| 2 | Data + workflow | `projects → experiments → variants → metrics`; workflow JSON-u Postgres-də (jsonb), zod ilə yoxlanır | 8 (+6, 7) | ⏳ |
| 3 | Redaktor | rf-playground-un 5 kutusu buraya köçür, Save → API | 8 (+7.2) | ⏳ |
| 4 | Run backend-də | topological sıra, hər kutunun statusu DB-də (pending → running → done / failed) | 8 (+6.3, 6.4) | ⏳ |
| 5 | Video kutusu | fake video API: sorğu → bir az sonra webhook ilə nəticə | 9 | ⏳ |
| 6 | Campaign kutusu | fake reklam API: kampaniya PAUSED, gündəlik metrik, CPA → Condition qərar verir | 8 (+7, 7.1) | ⏳ |
| 7 | Log-lar | hər qaçış: kim, nə etdi, nə qədər çəkdi, niyə uğursuz oldu | 10 | ⏳ |
| 8 | Təhlükəsizlik | qaydalar + agent `.env` və prod DB görmür (yoxlama) | 11 | ⏳ |
| 9 | Supabase | DB Supabase-ə köçür, connection string-i **özün** `.env`-ə yazırsan | 12 | ⏳ |

Qovluq strukturunu (`server/`, `web/` və s.) **sən** qurursan. Ondan sonra `CLAUDE.md`-dəki "Commands" cədvəlini doldur.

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

## Necə işləyirik

- Bu qovluğu VS Code-da **ayrıca pəncərədə** aç (`code mini-marketing-os`). Hook-lar, `/ticket`, `/judge` və skill-lər yalnız Claude bu qovluqda açılanda bu layihənin ayarları ilə işləyir.
- Bir ticket-in yolu hotel-dəki kimidir: `/ticket` → oxu → worktree → agent → Stop hook → `/judge` → merge.
