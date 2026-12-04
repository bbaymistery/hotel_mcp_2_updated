# 11 — Təhlükəsizlik qaydası (agentlər üçün)

[← README-yə qayıt](README.md) · [← 10 — Agent observability](10-agent-observability.md) · [13 — Final →](13-final.md)

**Nədir:** agentlər çox iş görür, amma **prod DB-yə, `.env`-ə və açarlara toxunmamalıdırlar**. Bunu yalnız "xahiş" kimi yazmaq bəs etmir, **qayda və kilid** lazımdır.

## 1. Üç qat qoruma
| Qat | Nə edir | Hotel-də artıq var |
|---|---|---|
| **Qayda** (`CLAUDE.md`) | Agentə nəyin qadağan olduğunu deyir | Qismən |
| **Kilid** (settings `deny`, hook) | Agent istəsə də edə bilmir | `.env` oxumaq deny ✅ |
| **İzolyasiya** | Test DB ayrıdır, prod açarı agentin mühitində yoxdur | 0.5 `tests/setup-env.ts` ✅ |

Qayda + kilid birlikdə işləyir: qayda agentə nə etməməli olduğunu deyir, kilid isə səhv olsa belə zərəri dayandırır.

## 2. Qaydalar siyahısı (CLAUDE.md-yə)
- Agent `.env`, `.env.*` faylını, açarları və token-ləri **oxumur, çap etmir, commit etmir**.
- Agent **prod DB-yə qoşulmur**. Testlər yalnız test DB-də işləyir və bunu kod yoxlayır (0.5-dəki kilid).
- Migration-ı agent prod-a **tətbiq etmir**. `migrate deploy` yalnız CI və ya insan tərəfindən işlədilir.
- Supabase `service_role` açarı agentə **verilmir** (RLS-i keçir, 6.5-ə bax).
- Reklam hesabı: kampaniyalar yalnız **PAUSED** yaradılır, büdcə limiti kodda yazılır, test hesabı işlədilir (7.1).
- Agent **commit/push/merge etmir**. Merge qərarını insan verir.
- Log-a secret yazılmır (10).

## 3. Kilid nümunəsi (`.claude/settings.json`, layihə səviyyəsində)
```json
{
  "permissions": {
    "deny": [
      "Read(./.env)", "Read(./.env.*)",
      "Bash(npx prisma migrate deploy:*)",
      "Bash(git push:*)"
    ]
  }
}
```
Dəqiq sintaksisi tətbiq etməzdən əvvəl Claude Code sənədində yoxla. Qlobal `~/.claude` faylına toxunma, yalnız layihə faylını dəyiş.

## 4. Prompt — Mini Marketing OS repo-sunda

````text
Context: this repo is "Mini Marketing OS". Agents write most of the code. I want a written safety rule
plus technical locks so agents cannot touch production data or secrets.

Task:
1. Add a "Security rules for agents" section to CLAUDE.md: never read/print/commit `.env*` or keys;
   never connect to the production DB; tests only on the test DB; never run `prisma migrate deploy`;
   never use the Supabase service_role key; ad campaigns only PAUSED with a budget cap in code;
   no commit/push/merge; never log secrets.
2. Add matching deny rules to the PROJECT `.claude/settings.json` only (check the current Claude Code
   docs for the exact permission syntax; do not guess). Do not touch my global ~/.claude files.
3. Add a test-setup guard: tests refuse to run if DATABASE_URL does not point to the test database
   (compare by a TEST marker in the URL or a separate TEST_DATABASE_URL; do not print the URL).
Rules: do not read `.env`, no commit/push. Show me the diff summary at the end.
````

## Yadda saxla
- **Qayda + kilid + izolyasiya.** Bunların biri olmasa, digərləri boşluq qoyur.
- Ən güclü qoruma: **prod açarı agentin mühitində ümumiyyətlə yoxdur**.
