006 `main`-dədir ✅ (`322e50c ... (ticket 006) (#7)`), GitHub-dakı branch də silinib. `--force` ilə silmək təhlükəsizdir, çünki worktree-də qalan yeganə fayl `NIGHT-REPORT.md`-dir.

**Təmizlik:** 006 pəncərəsini **bağla**, sonra əsas pəncərənin terminalında:
```powershell
git worktree remove ../hootel-wt-flaky --force
git branch -D agent/flaky-idempotency-test
git pull
git fetch --prune
```
Qovluq qalsa: `Remove-Item -Recurse -Force ..\hootel-wt-flaky`

---

**Excalidraw üçün prompt.** Bunu kopyala və Claude-a göndər:

```
Draw an Excalidraw diagram of my agent workflow. Hand-drawn style, left-to-right swimlanes, short labels, color-coded: blue = me (human), green = agent, orange = automatic checks, purple = review, gray = git/GitHub.

1. PLAN (main branch, me)
   /ticket "<request>" → tickets/NNN-*.md (Goal, Scope, Out of scope, Given/When/Then criteria each with a test file, Follow-ups; no "optional")
   → I review with 4 questions (scope safe? tests enough? behavior change? do I want this?)
   → commit + push tickets to main (write all tickets in main first so numbers don't collide)

2. WORKTREE SETUP (per ticket)
   git worktree add ../<folder> -b agent/<slug>
   copy .env.test (each worktree gets its OWN Neon test DB: test, test-2) — tests can never reach production (setup-env.ts lock)
   npm install + npm ci --prefix client (the agent can do this itself)

3. IMPLEMENT (agent, one VS Code window per worktree; several run IN PARALLEL)
   "Implement tickets/NNN-*.md"

4. STOP HOOK LOOP (automatic, inner loop)
   every Edit/Write → mark-dirty.mjs creates marker .claude/.needs-verify
   agent wants to say "done" → Stop hook runs verify.mjs
   marker? no → stop immediately | yes → typecheck → client typecheck → build → test
   all green? yes → marker deleted, agent stops | no → "VERIFY FAILED attempt n/3", agent keeps fixing (arrow back to edit)
   after 3/3 → "Human review needed" → me

5. JUDGE (review loop)
   /judge → Claude code-reviewer + Codex (different vendors) → table: blocker / major / minor / question
   APPROVE if no blocker/major → I decide which findings to fix (fixes go back through the Stop hook)
   unfixed findings → Follow-ups / PR description
   extra: mutation test (break code on purpose → test must fail → restore)

6. SHIP (me)
   commit → push → Pull Request → Squash and merge → Delete branch
   cleanup: git worktree remove (--force only after git status) → git branch -D → git pull → git fetch --prune

7. OUTER LOOPS (time)
   /loop = same prompt on a timer in an open session (e.g. every 10m run tests)
   Night run = one long task (setup → implement → judge → NIGHT-REPORT.md, no commit) + Auto mode + PC sleep off → morning: I read report, decide, merge
   /schedule = same in the cloud (PC can be off) — next step

Bottom banner: "Verified ticket = Stop hook green + judge APPROVE. Agents never merge; I'm responsible."
Side note with real examples: 001 pagination, 002 refactor (live hook), 003+004 parallel, 005+006 night run.
```