# 10 — Agent observability

[← README-yə qayıt](README.md) · [← 9 — Video OS](9-video-os.md) · [11 — Təhlükəsizlik →](11-tehlukesizlik.md)

**Nədir:** hər qaçışın izi, yəni **kim, nə vaxt, nə etdi, nə qədər çəkdi, niyə sındı**. BOS.pro-da bunun adı "Agent Insights"dır. Stand-up-larda da "agent-performance review" keçirilir.

## 1. İki səviyyə
| Səviyyə | Nəyi izləyirik | Nümunə |
|---|---|---|
| **Məhsul daxilində** | Workflow run-ları və node-lar | "Run #42: Video node 3 dəfə retry etdi, sonra failed oldu" |
| **İnkişaf agentləri** | Kodu yazan Claude/Codex sessiyaları | "Ticket 007: 2 Stop-hook cəhdi, judge 1 tapıntı tapdı, 40k token getdi" |

## 2. Nə saxlanır (məhsul daxilində)
```
workflow_runs      (id, workflow_id, status, started_at, finished_at, error)
node_runs          (id, run_id, node_id, node_type, status, attempt, started_at, finished_at,
                    input_json, output_json, error_code, error_message)
```
- **Strukturlu log**: mətn deyil, sahələrdən ibarət JSON (`run_id`, `node_id`, `duration_ms`, `error_code`). Belə log-u filtrləmək və saymaq olur.
- **Correlation id**: bir run-un bütün log-larında eyni `run_id` olur, beləliklə bir sorğu ilə hamısını tapmaq olur.
- **Secret yox**: log-a token, açar və tam email yazılmır (11-ə bax).

## 3. Hansı rəqəmlərə baxılır
| Metrik | Sual |
|---|---|
| Uğur faizi | Run-ların neçə faizi `done` oldu? |
| Orta müddət | Hansı node ən yavaşdır? |
| Retry sayı | Hansı provayder tez-tez sınır? |
| Xəta növləri | Ən çox hansı `error_code` gəlir? |

## 4. İnkişaf agentləri üçün (artıq bildiklərin)
- Stop hook nəticəsi (yaşıl/qırmızı, neçə cəhd): addım 2.
- Judge tapıntıları: addım 3.
- Token xərci: addım 5.5.
- Gecə qaçışında `NIGHT-REPORT.md`: addım 5.

Bunları bir cədvəldə yığmaq "agent performance" deməkdir.

## 5. Prompt — Mini Marketing OS repo-sunda

````text
Context: this repo is "Mini Marketing OS" (see CLAUDE.md and openspec/). Workflows run on the backend
node by node. I want observability: for every run, who/what/when/how long/why it failed.

Task: spec first, then tickets. No application code in this session.
1. Write an OpenSpec change "run-observability":
   - tables `workflow_runs` and `node_runs` (status, attempt, timings, input/output json, error_code)
   - structured JSON logging with a correlation id (run_id) through the run engine and webhooks
   - never log secrets, tokens or full emails (add a small redact helper)
   - GET /api/runs/:id returning the run with its node_runs
   - a simple "Runs" page in web/: list of runs, click → timeline of nodes with status colors
   - a stats endpoint: success rate, avg duration per node type, retries per provider
2. Split into small tickets in `tickets/`, mark parallel ones.
Rules: no `.env` reading, no commit/push. List created files at the end.
````

## Yadda saxla
- "Sındı" demək bəs etmir. Gərək **harada, niyə və neçənci cəhddə** sındığı bilinsin.
- Log-u strukturlu yaz, `run_id` ilə bağla, içinə secret yazma.
