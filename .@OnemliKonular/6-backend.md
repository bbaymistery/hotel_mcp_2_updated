# 6 — Backend əsasları (bu layihənin kodu üzərində)

[← README-yə qayıt](README.md)

| # | Mövzu | Status |
|---|---|---|
| 6.1 | Bir sorğunun yolu: Express → router → zod → service → Prisma → Postgres → outbox | ✅ |
| 6.2 | Postgres + Prisma: schema, migration, `EXCLUDE` | ✅ |
| 6.3 | Transaction | ✅ |
| 6.4 | Webhooks + outbox + retry + idempotency | ✅ |
| 6.5 | Supabase: Auth, RLS, Realtime, Storage, Edge Functions; Neon + Prisma ilə fərqi | ✅ |

---

## 6.1 — `POST /api/bookings` başdan sona

### Xəritə

| # | Qat | Fayl | Frontend bənzətməsi |
|---|---|---|---|
| 1 | Express app (giriş qapısı) | `src/api/app.ts:35-60` | `App.tsx`-dəki `<Routes>` |
| 2 | Router | `src/api/routes/booking.router.ts:16-35` | `<Route path="/bookings">` |
| 3 | zod (yoxlama + təmizləmə) | `src/schemas/booking.schema.ts` | form validation |
| 4 | Service (biznes məntiqi) | `src/services/booking.service.ts:95` `bookRoom` | custom hook / API qatı |
| 5 | Prisma (TS → SQL) | `tx.booking.create(...)` | axios: kod yazırsan, arxada HTTP gedir |
| 6 | Postgres (Neon) | `rooms`, `customers`, `bookings`, `webhook_outbox` | paylaşılan "əsl" yaddaş |
| 7 | Outbox → webhook | `src/services/webhook.service.ts` | "sonra göndər" növbəsi |

### 1. Express app
- `app.use(...)` = **middleware**: hər sorğu ardıcıl keçir (axios interceptor zənciri kimi).
- `cors()` → başqa domendən (Netlify) gələn sorğuya icazə.
- `express.json()` → body JSON-dan obyektə (`req.body`). Router-dən **əvvəl** olmalıdır.
- `new BookingService(prisma, webhookService)` = **dependency injection**: asılılıq parametr kimi verilir → testdə başqa DB vermək olur (React props kimi).

### 2. Router — nazikdir
Oxuyur (idempotency key: header və ya body) → `zod.parse` → `bookingService.bookRoom` → `201` (yeni) / `200` (təkrar).
Xəta → `next(error)` → `apiErrorHandler` (ticket 005).

### 3. zod
- **Yoxlayır:** səhv → `ZodError` → error-handler → **400 `INVALID_INPUT`**.
- **Təmizləyir:** `.trim().toLowerCase()` → service təmiz data alır (`validated`, `req.body` yox).
- **`.refine`** → sahələr arası qayda: `check_out > check_in`.
- Tarixlər `date.schema.ts`-dən keçir: `YYYY-MM-DD`, 2000–2099, uzun il, ay uzunluğu.
- `z.infer` → TS tipi schema-dan avtomatik çıxır; yoxlama və tip ayrılmır.

**Nümunə: `guests: "iki"`**
```
fetch → cors ✅ → json ✅ → router ✅ → zod 🛑 → error-handler → 400
                                         ✗ service  ✗ Prisma  ✗ Postgres
```
Pis data DB-yə heç çatmır. `guests: 0` (`.positive()`) və `guests: 20` (`.max(10)`) da 400 verir.

### 4. Service — `bookRoom` (hamısı bir transaction-da)

| Addım | Nə edir | Niyə |
|---|---|---|
| 0 | Gecə sayı, hash, Date | DB-dən əvvəl ucuz hesablama |
| 1 | **Idempotency:** key var? hash eyni → köhnəni qaytar (200); fərqli → 409 | Təkrar basma iki rezerv yaratmasın |
| 2 | **`SELECT ... FOR UPDATE`** — otağı kilidlə; var? aktiv? tutum? | Eyni otağa eyni anda iki sorğu → biri gözləyir |
| 3 | **Overlap yoxlaması** → 409 `ROOM_UNAVAILABLE` | Double booking olmasın |
| 4 | Müştəri: email ilə tap / yarat | Dublikat müştəri olmasın |
| 5 | Qiymət **sentlə** (integer) | Pulda float olmaz |
| 6 | `bookings`-ə yaz | |
| 7 | `webhook_outbox`-a yaz (`PENDING`) | Webhook itməsin |
| 8 | **Commit-dən sonra** webhook göndərməyə başla | Uğursuz rezerv üçün xəbər getməsin |
| 9 | DB `EXCLUDE` xətası (`23P01`) → 409 | İkinci qoruma xətti |

**Double booking-ə qarşı 3 qat:** kilid (2) + tətbiq yoxlaması (3) + DB constraint (9).

### 5. Prisma — TypeScript → SQL
```ts
tx.booking.count({ where: { room_id, status: 'CONFIRMED', check_in: { lt: out }, check_out: { gt: in } } })
```
```sql
SELECT COUNT(*) FROM bookings
WHERE room_id = $1 AND status = 'CONFIRMED' AND check_in < $2 AND check_out > $3;
```
- `prisma/schema.prisma` → model ↔ cədvəl (`@@map("bookings")`). Tiplər buradan generasiya olunur.
- Prisma-nın ifadə edə bilmədiyi yerdə → **xam SQL** (`$queryRaw`, `FOR UPDATE`). `${}` parametr kimi gedir, SQL injection olmur.
- Bağlantı: `src/db/prisma.ts` → `DATABASE_URL` → Neon (bir dəfə yaradılır, singleton).

### 6. Postgres — uğurlu rezervdən sonra nə qalır
| Cədvəl | Nə düşür |
|---|---|
| `customers` | yeni müştəri (email `@unique`) — yoxdursa |
| `bookings` | 1 sətir, `CONFIRMED`, `idempotency_key @unique` |
| `webhook_outbox` | 1 sətir, `booking.created`, `PENDING`, `retry_count 0` |

DB özü də qoruyur: `@unique` (email, idempotency key) + `EXCLUDE` constraint (`prisma/migrations/0_init/migration.sql`): eyni otaq + üst-üstə düşən tarix + `CONFIRMED` → DB rədd edir.

### 7. Outbox → webhook
- Booking və outbox **eyni transaction**-da → ya ikisi də var, ya heç biri.
- Commit-dən sonra `triggerAsyncDispatch` → `queueMicrotask` → cavab müştəriyə **gözləmədən** gedir, webhook fonda göndərilir.
- Uğursuz → `retry_count + 1`, `next_retry_at`; 5 cəhddən sonra `FAILED`. (Ətraflı 6.4-də.)

### Müşahidə (follow-up namizədi)
`booking.service.ts`-də `lockedRooms: any[]` və `catch (error: any)` var — qayda "heç vaxt `any`". Köhnə kod; ayrıca ticket.

### Müsahibə cümləsi
> "Sorğu nazik router-dən keçir, zod ilə yoxlanır, biznes məntiqi service-də bir transaction-dadır.
> Double booking-ə qarşı 3 qat: row lock, tətbiq yoxlaması, Postgres EXCLUDE constraint.
> Webhook-lar outbox pattern ilə commit-dən sonra göndərilir."

---

## 6.2 — Postgres + Prisma: schema, migration, EXCLUDE

### Üç fayl, üç rol
| Fayl | Nədir | Bənzətmə |
|---|---|---|
| `prisma/schema.prisma` | DB-nin **necə olmalı olduğu** | TS `interface` |
| `prisma/migrations/*/migration.sql` | Ora gətirən **SQL addımları** (tarixçə) | git commit-ləri |
| `@prisma/client` | Schema-dan **generasiya** olunan TS kodu | OpenAPI-dən yaranan client |

### Schema oxumaq
- `@id` = primary key · `String?` = NULL ola bilər · `@unique` = təkrar olmaz · `@default(...)`
- `@db.Date` = yalnız tarix · `@@map("bookings")` = əsl cədvəl adı
- `@relation(... onDelete: Restrict)` = rezervi olan otaq silinmir
- `@@index([...])` = sorğu bütün cədvəli oxumasın (kitab indeksi)

### Migration
| Əmr | Harada | Nə edir |
|---|---|---|
| `npx prisma migrate dev --name x` | lokal / test DB | schema ↔ DB fərqindən yeni SQL **yaradır** + tətbiq edir |
| `npm run db:migrate` (`migrate deploy`) | prod | yalnız tətbiq olunmamışları **işlədir** |
| `prisma generate` | hər yerdə | TS client-i yeniləyir (`postinstall`, `build`) |

DB `_prisma_migrations` cədvəlində hansı migration-ların tətbiq olunduğunu saxlayır.

**Niyə əllə dəyişdirilmir:** tətbiq olunmuş fayl dəyişsə → prod onu bir daha işlətmir, DB-lər fərqlənir (**drift**), Prisma hash fərqinə görə xəta verir. Səhv → **yeni** migration (push olunmuş commit-i dəyişmək əvəzinə yeni commit kimi).

**Agent riski:** `migrate dev` / `migrate reset` prod `DATABASE_URL`-ə baxsa → data silinə bilər. Kilid: 0.5 (test DB), qayda: 11.

### EXCLUDE (`migration.sql:75-82`)
```sql
EXCLUDE USING gist ("room_id" WITH =, daterange("check_in","check_out",'[)') WITH &&)
WHERE ("status" = 'CONFIRMED');
```
"Eyni otaq + kəsişən tarix + ikisi də CONFIRMED" → Postgres rədd edir (`23P01`).
- `'[)'` → çıxış günü daxil deyil: 10→12 və 12→14 toqquşmur.
- `btree_gist` əlavəsi lazımdır (mətn + aralıq bir indeksdə).
- Prisma dilində yazıla bilmir → SQL-ə əllə əlavə olunub → schema.prisma-da görünmür. Ona görə CLAUDE.md: "Never remove".
- `@unique` = "eyni dəyər olmaz"; EXCLUDE = "bu dəyərlər **birlikdə** şərtlə toqquşmaz".

### Hansı qat nəyi tutur
| Hadisə | Kim tutur |
|---|---|
| Səhv tip / qayda | zod → 400 |
| Eyni anda iki sorğu, eyni otaq | `FOR UPDATE` → ikinci gözləyir → overlap → 409 |
| Kodda bug | EXCLUDE → 409 |
| Eyni email | `@unique` |

**İşdə:** "son qoruma DB-də olur" — kod da, agent də səhv edə bilər.

---

## 6.3 — Transaction

**Nədir:** bir neçə əməliyyat = bir bütöv. Ya hamısı (**COMMIT**), ya heç biri (**ROLLBACK**). Bank köçürməsi kimi.

### `bookRoom` (`booking.service.ts:104`)
```ts
await this.prisma.$transaction(async (tx) => { ...; return x; })  // return → COMMIT, throw → ROLLBACK
```
- İçəridə **`tx`**, `this.prisma` yox — yoxsa həmin sorğu transaction-dan kənarda qalır (review-da klassik bug).
- Rollback üçün `throw` bəsdir.
- Booking + outbox eyni transaction-da → "rezerv var, webhook itdi" mümkün deyil.

### Race condition və `FOR UPDATE`
Default **READ COMMITTED**. Kilidsiz:
```
A: count → 0     B: count → 0     → ikisi də INSERT → DOUBLE BOOKING
```
`SELECT ... FOR UPDATE` ilə otaq sətri kilidlənir → B gözləyir → A commit edir → B count → 1 → 409.
Kilid yalnız **o otağa** — başqa otaqlar gözləmir. Üçüncü qat: EXCLUDE.

### Oxu transaction-ı (`listBookings`, ticket 001)
`$transaction([findMany, count], { isolationLevel: RepeatableRead })` → ikisi də eyni snapshot-u görür, səhifə və `total` uyğun gəlir.

| Isolation | Nə görür | Bizdə |
|---|---|---|
| READ COMMITTED | hər sorğu öz anını | `bookRoom` + `FOR UPDATE` |
| REPEATABLE READ | bütün transaction bir snapshot | `listBookings` |
| SERIALIZABLE | sanki növbə ilə; toqquşmada xəta + retry | yox |

### Qaydalar
1. Qısa saxla (Prisma interactive default 5 s).
2. İçəridə **xarici API yox** (webhook, Stripe, Meta Ads, AI video) → commit-dən sonra; içəridə yalnız outbox qeydi.
3. Hər yerdə `tx`.
4. Yoxla + yaz **eyni** transaction-da.

**İşdə:** "büdcəni yoxla → kampaniyanı işə sal", "CR çıx → agent tapşırığı yarat" = lock + check + write, xarici API commit-dən sonra.

---

## 6.4 — Webhooks + Outbox + Retry + Idempotency

**Webhook** = hadisə olanda server özü başqa serverə POST göndərir (polling-in əksi). Bizdə: `booking.created` → `src/webhooks/simulated-receiver.ts`.

### Problem
| Sadəlövh yol | Nə səhv gedir |
|---|---|
| Transaction **içində** POST | kilid uzun qalır; rollback olsa → olmayan rezerv haqqında xəbər |
| Commit-dən **sonra** birbaşa POST | arada çöksə → xəbər həmişəlik itir |

### Outbox pattern
```
[TX] booking INSERT + webhook_outbox INSERT (PENDING) → COMMIT
       → commit-dən sonra: oxu → POST → DELIVERED / retry
```
Server çöksə də sətir `PENDING` qalır → açılışda `recoverPendingEvents` göndərir (`src/api/server.ts:20-24`).

### Retry (`webhook.service.ts:66-137`)
- Uğurlu → `DELIVERED`. Uğursuz → `retry_count+1`, `last_error`, `next_retry_at`.
- Backoff: **1s → 5s → 15s → 30s** (`src/config/index.ts`); 5-ci cəhd → **`FAILED`** (limit, sonsuz yox).

### Idempotency — iki tərəf
| Harada | Necə | Qoruyur |
|---|---|---|
| Giriş | `Idempotency-Key` + `request_hash` | iki klik → bir rezerv |
| Çıxış | qəbul edən `event.id`-ni yadda saxlayır | iki çatdırılma → bir təsir |

**At-least-once:** POST uğurlu, `DELIVERED` yazılmamış çöküş → təkrar göndərilir → qəbul edən idempotent olmalıdır (Stripe, Meta, Runway eyni).

### Kodda boşluqlar (follow-up namizədləri)
1. 🔴 **Retry vaxtında işləmir:** `next_retry_at` yazılır, amma periodik worker yoxdur; `recoverPendingEvents` yalnız server açılanda. → periodik worker / cron.
2. 🟡 Qəbul edənin `processedEventIds` = RAM-da `Set` → restart-da itir. → DB cədvəli.
3. 🟡 İki instance eyni `PENDING` sətri göndərə bilər. → `FOR UPDATE SKIP LOCKED`.
4. ⚪ `config/index.ts`-də `dbPath`, `busyTimeoutMs` — köhnə SQLite qalığı.

### İşdə
AI video (Runway/Kling/Veo): sorğu → `job_id, processing` → webhook "hazırdır". Lazım:
- **gələn** webhook: imza yoxla, `event.id` ilə idempotent, tez 200, iş fonda; ehtiyat: polling
- **gedən** hadisə: outbox + retry + limit + `FAILED` → insan baxır

**Yadda saxla:** outbox = xəbəri itirmə · retry + backoff + limit = inad et, sonsuz yox · idempotency = iki dəfə gəlsə də bir dəfə işlə.

---

## 6.5 — Supabase

**Supabase = Postgres + ətrafında hazır backend** (Firebase-in SQL versiyası). Elanda: "PostgreSQL/Supabase".

### İçində nə var
| Hissə | Nə edir | Bizdə əvəzi |
|---|---|---|
| Database | adi Postgres | Neon |
| Auto API | hər cədvəl üçün avtomatik REST | Express router-lər |
| Auth | qeydiyyat, login, Google, JWT | yoxdur |
| **RLS** | "kim hansı sətri görür" — DB-nin içində | yoxdur |
| Realtime | DB dəyişəndə frontend dərhal bilir (WebSocket) | yoxdur |
| Storage | fayllar (şəkil, video) | yoxdur |
| Edge Functions | kiçik server funksiyaları (webhook qəbulu) | Express route |

### Frontend-dən
```ts
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const { data, error } = await supabase.from('experiments').select('*').eq('project_id', 'p_1');
```
Arada Express yoxdur → qorumanı **RLS** edir.

### RLS
```sql
alter table experiments enable row level security;
create policy "own projects only" on experiments for select
  using (project_id in (select id from projects where owner_id = auth.uid()));
```
İstifadəçi yalnız öz layihələrinin eksperimentlərini görür. **RLS-siz Supabase = açıq qapı** (ən çox rast gəlinən xəta).
Bizdə bu qayda Express-də olmalı idi və yoxdur (GET /api/bookings). Supabase-də DB-dədir → hansı yoldan gəlsə işləyir.

### İki açar
| Açar | Harada | RLS |
|---|---|---|
| `anon` | frontend, açıq ola bilər | işləyir |
| `service_role` | yalnız server | **keçir** — hər şeyi görür/silir |

`service_role` → heç vaxt frontend-ə, git-ə, agentin oxuya biləcəyi yerə (bax addım 11).

### Neon + Prisma ilə fərq
| | Bizdə | Supabase |
|---|---|---|
| DB | Postgres | Postgres (EXCLUDE, transaction, `FOR UPDATE` eyni işləyir) |
| API | əllə | avtomatik + RLS |
| Biznes məntiqi | service | server / Edge Function / SQL funksiyası (`rpc`) |
| Migration | `prisma migrate` | `supabase migration` (SQL) və ya Prisma |
| Test DB | Neon branch | lokal `supabase start` (Docker) / ayrıca layihə |

"Ya o, ya bu" deyil: çox komanda Supabase DB + Prisma işlədir. 6.1–6.4 olduğu kimi keçərlidir.

### Marketing OS-də
| Ehtiyac | Supabase |
|---|---|
| `projects`, `experiments`, `variants`, `metrics` | Database |
| Müştəri yalnız öz kampaniyasını görsün | RLS |
| Agent kampaniyanı işə saldı → dashboard dərhal yenilənsin | Realtime |
| Video OS videoları | Storage |
| Meta / Runway webhook-u | Edge Function (+ 6.4 idempotency, outbox) |
| Müştəri login | Auth |

BOS.pro-nun Supabase-i necə işlətdiyini bilmirik — ilk həftə görəcəksən.

**Yadda saxla:** Supabase = Postgres + API + Auth + RLS + Realtime + Storage + Edge Functions · RLS-siz açıq qapı · `service_role` agentə yox.
