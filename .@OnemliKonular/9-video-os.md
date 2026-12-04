# 9 — Video OS əsasları

[← README-yə qayıt](README.md) · [← 8 — Mini Marketing OS](8-mini-marketing-os.md) · [10 — Agent observability →](10-agent-observability.md)

**Nədir:** reklam üçün videoların AI ilə yaradılması. Mini Marketing OS-da bu, **"Video creative" node-unun backend tərəfidir**.

## 1. AI video API-ləri niyə "asinxron"dur
Video yaratmaq dəqiqələr çəkir, ona görə HTTP sorğusu cavabı gözləyə bilmir. Axın belə gedir:

```
1. POST /generate { prompt }      → cavab dərhal: { job_id, status: "queued" }
2. Provayder fonda videonu yaradır (1–10 dəq)
3. Nəticə 2 yolla gəlir:
   a) Webhook: provayder bizim URL-ə POST edir { job_id, status: "succeeded", video_url }
   b) Polling: biz hər N saniyədən bir GET /jobs/{job_id} edirik
```

| Provayder | Nə edir |
|---|---|
| Runway, Kling, Google Veo | Mətndən/şəkildən video (text-to-video) |
| **Remotion** | React komponentlərindən video **render** edir (məsələn, şablon: loqo + mətn + qiymət) |

Bu provayderlərin hansı yolu dəstəklədiyini (webhook və ya polling) hər birinin öz sənədində yoxla. Burada təxmin etmirəm.

## 2. 6-cı addımla əlaqə (yeni heç nə yoxdur)
| Problem | Həll | Harada öyrəndik |
|---|---|---|
| Webhook iki dəfə gələ bilər | Dedupe `job_id` / `event.id` ilə | 6.4 idempotency |
| Webhook heç gəlməyə bilər | Polling ehtiyat yol kimi + timeout → FAILED | 6.4 retry |
| Run uzun çəkir | Workflow node statusu: `waiting` → webhook gələndə `done` | 8 run engine |
| Xarici API transaction-da çağırılmır | Əvvəlcə DB-yə `job` yaz, commit et, sonra API-yə sorğu göndər | 6.3 + outbox |

## 3. Mini Marketing OS-da necə görünür
```
Run → "Video creative" node → video_jobs cədvəlinə yaz (status: queued)
    → fake provider adapter (5 san sonra özü webhook göndərir)
    → POST /webhooks/video → job = succeeded, node = done → növbəti node
```
- Cədvəl: `video_jobs (id, workflow_run_id, node_id, provider, provider_job_id, status, video_url, attempts, created_at)`.
- **Fake adapter**: real API yoxdur, pul getmir, test asandır. Real provayder sonra eyni interface-in arxasına qoşulur.

## 4. Prompt — Mini Marketing OS repo-sunda (8 bitəndən sonra)

````text
Context: this repo is "Mini Marketing OS" (see CLAUDE.md and openspec/). The workflow has a
"Video creative" node. Real AI video APIs (Runway, Kling, Veo) are asynchronous: you start a job, and the
result arrives later via webhook or polling.

Task: spec first, then tickets. No application code in this session.
1. Write an OpenSpec change "video-generation" covering:
   - a `VideoProvider` interface (startJob, getJob) and a FakeVideoProvider that "finishes" after a few
     seconds and calls our webhook endpoint
   - a `video_jobs` table (status: queued/running/succeeded/failed, attempts, video_url)
   - POST /webhooks/video: zod-validated, idempotent (same provider_job_id twice = no double effect)
   - polling fallback + timeout → failed
   - workflow run: the Video node waits (status "waiting") and continues when the job succeeds
   - the external call is never made inside a DB transaction
2. Split into small tickets in `tickets/` (same format as existing tickets), mark parallel ones.
Rules: no real API keys, no `.env` reading, no commit/push. List created files at the end.
````

Remotion üçün ayrıca kiçik məşq (istəsən): `npx create-video@latest` ilə şablon aç və bir React komponentini (loqo + başlıq) 5 saniyəlik video kimi render et.

## Yadda saxla
- AI video = **uzun iş**. Sorğu dərhal `job_id` qaytarır, nəticə isə **webhook və ya polling** ilə sonra gəlir.
- 6.4-də öyrəndiyin hər şey (idempotency, retry, outbox) burada təkrar işə düşür.
- Real API-dən əvvəl həmişə **fake adapter** qurulur.
