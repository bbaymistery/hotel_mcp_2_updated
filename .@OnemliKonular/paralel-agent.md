# Addım 4 — Paralel agentlər (plan)

**Məqsəd:** 2 ticket-i eyni anda, 2 ayrı worktree-də, 2 agentlə etmək. Hər agentin öz qovluğu, öz branch-i, öz test DB-si.

## Niyə worktree (Antigravity-dən fərqi)

| | Eyni qovluqda bir neçə agent | Hər agentə worktree |
|---|---|---|
| Fayllar | Eyni fayllar, bir-birinə mane olur | Hər agentin öz kopyası |
| Testlər | Kim sındırdı? bilinmir | Hər test yalnız öz dəyişikliyini yoxlayır |
| Review | Hamısı bir diff-də | 1 ticket = 1 PR |

## Ticket-lər (fərqli fayllar → konflikt yoxdur)

| Ticket | İş | Fayllar | Branch | Test DB |
|---|---|---|---|---|
| 003 | Tapılmayan booking 404 → `AppError` | `booking.router.ts`, `app-error.ts`, `tests/api/...` | `agent/booking-404-apperror` | Neon `test` |
| 004 | `id desc` tiebreaker testi | `tests/integration/booking-service-queries.test.ts` | `agent/tiebreaker-test` | Neon `test-2` |

**Seçim qaydası:** paralel ticket-lər **eyni fayla toxunmamalıdır**.

## Niyə 2-ci test DB

İki hook eyni anda `npm test` işlədir. Eyni DB-də bir test digərinin datasını silə bilər → təsadüfi qırmızı. Həll: hər worktree-yə ayrıca Neon branch.

## Addımlar

| # | Harada | Nə |
|---|---|---|
| 1 | Əsas pəncərə, Claude | `/ticket` → 003 (sonra 004, **ardıcıl**) |
| 2 | — | Hər iki kartı oxu (4 sual) |
| 3 | Əsas pəncərə, terminal | İki kartı commit + push |
| 4 | Neon | `test`-dən `test-2` branch yarat, connection string götür |
| 5 | Əsas pəncərə, terminal | 2 worktree aç; birinə `.env.test`, digərinə `test-2` URL-li `.env.test` |
| 6 | Hər worktree, terminal | `npm install` + `npm ci --prefix client` |
| 7 | Hər worktree, Claude | `Implement tickets/00X-*.md` — **eyni anda** |
| 8 | Hər worktree | Hook hər birində ayrıca işləyir (yaşıl/qırmızı) |
| 9 | Hər worktree, Claude | `/judge` → düzəlişlər |
| 10 | GitHub | 2 PR → birincini merge et → ikinci "Able to merge"-mi? yoxla → merge |
| 11 | Əsas pəncərə | Hər iki worktree-ni təmizlə + `git pull` |

## Excalidraw sxemi üçün

```
               main (tickets 003, 004)
                 │
        ┌────────┴────────┐
   worktree A          worktree B
   agent/...apperror   agent/tiebreaker-test
   Neon: test          Neon: test-2
   Agent 1             Agent 2        ← eyni anda
   Stop hook loop      Stop hook loop
   /judge              /judge
   PR #A               PR #B
        └────────┬────────┘
              main (merge 1, sonra 2)
```

## Real işdə

Əllə 2 pəncərə açmaq = öyrənmək üçün. Real işdə bir əmr worktree yaradır, agenti fonda işə salır; sən yalnız nəticələrə (yaşıl / "Human review needed" / judge) baxırsan.
