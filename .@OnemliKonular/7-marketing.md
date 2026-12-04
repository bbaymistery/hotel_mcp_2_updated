# 7 — Marketing domeni: terminlər, A/B test, eksperiment dövrü

[← README-yə qayıt](README.md)

## 1. Huni (funnel) — hər şey buradan başlayır
```
Göstərilmə (impression) → Klik → Landing səhifə → Konversiya (alış / qeydiyyat / lead)
     100 000               2 000                       50
```
Büdcə: **$1 000** · Gəlir: **$3 000** (50 alış × $60)

## 2. Terminlər (eyni nümunə ilə)

**Nümunənin rəqəmləri (hamısı bunlardan hesablanır):**

| Rəqəm | Dəyər | Mənası |
|---|---|---|
| Xərc | **$1 000** | reklama verilən pul |
| Göstərilmə | **100 000** | reklam 100 000 dəfə ekranda göründü |
| Klik | **2 000** | 2 000 nəfər reklama basdı |
| Konversiya | **50** | 50 nəfər **hədəf hərəkəti** etdi (bu nümunədə: aldı) |
| Gəlir | **$3 000** | 50 alış × $60 |

**Konversiya nədir?** Reklamdan **istədiyin əsas hərəkət**. Biznesə görə dəyişir:
mağaza → **alış**, otel → **rezerv**, xidmət → **qeydiyyat / müraciət (lead)**, app → **yükləmə**.
Klik hələ konversiya deyil — adam sadəcə səhifəyə gəldi; konversiya = **gəlib istədiyini etdi**.

---

### CPM — Cost Per Mille ("1000 göstərilmənin qiyməti")
- **Düstur:** xərc ÷ göstərilmə × 1000
- **Niyə × 1000:** "Mille" latınca **min** deməkdir. Bir göstərilmənin qiyməti çox kiçikdir ($0.01), ona görə **1000-lik** hesablanır.
- **Hesab:** $1 000 ÷ 100 000 = $0.01 (bir göstərilmə) → × 1000 = **$10**
- **Mənası:** reklamı 1000 nəfərə göstərmək **$10**-a başa gəlir. Bahadırsa → auditoriya çox rəqabətlidir.

### CTR — Click-Through Rate ("neçə faiz basdı")
- **Düstur:** klik ÷ göstərilmə
- **Hesab:** 2 000 ÷ 100 000 = **2%**
- **Mənası:** reklamı görən 100 nəfərdən 2-si basdı. Aşağıdırsa → şəkil / video / mətn cəlbedici deyil.

### CPC — Cost Per Click ("bir klikin qiyməti")
- **Düstur:** xərc ÷ klik
- **Hesab:** $1 000 ÷ 2 000 = **$0.50**
- **Mənası:** saytına gələn hər adam sənə 50 sentə başa gəldi.

### CR — Conversion Rate ("basanlardan neçə faizi aldı")
- **Düstur:** konversiya ÷ klik
- **Hesab:** 50 ÷ 2 000 = **2.5%**
- **Mənası:** sayta gələn 100 nəfərdən 2.5-i aldı. Aşağıdırsa → landing səhifə zəifdir (qiymət, dizayn, sürət, forma).

### CPA — Cost Per Acquisition ("bir müştərinin qiyməti") ⭐ elanda var
- **Düstur:** xərc ÷ konversiya
- **Hesab:** $1 000 ÷ 50 = **$20**
- **Mənası:** hər alıcı sənə **$20** reklam pulu bahasına gəldi. **Marketing OS-in əsas hədəfi bunu endirməkdir.**

### ROAS — Return On Ad Spend ("reklam pulu neçə qat qayıtdı")
- **Düstur:** gəlir ÷ xərc
- **Hesab:** $3 000 ÷ $1 000 = **3×**
- **Mənası:** reklama qoyulan hər $1 → $3 gəlir gətirdi. 1×-dən aşağı → reklam pulunu belə qaytarmır.

### LTV — LifeTime Value ("müştəri ömrü boyu nə qədər gətirir")
- **Düstur:** müştərinin bütün alışlarının cəmi (bir il, bütün dövr)
- **Hesab:** ilk alış $60 + il ərzində təkrar alışlar $90 = **$150**
- **Mənası:** müştəri yalnız ilk alış deyil — geri qayıdır. Ona görə ilk alışda bir az ziyan belə ola bilər, əgər LTV böyükdürsə.

**Qızıl qayda:** **LTV > CPA** olmalıdır. LTV $150, CPA $20 → hər müştəridən qazanırsan. CPA $200 olsa → hər müştəri ziyandır.

## 3. Ən vacib fikir: CPA-nı nə endirir?

**Əvvəlcə terminlər (nümunədəki rəqəmlərlə):**
- **CPA(Cost Per Acquisition)** — bir müştərinin qiyməti: xərc ÷ konversiya → $1 000 ÷ 50 = **$20**
- **CPM(Cost Per Mille)** — reklamı 1000 nəfərə göstərməyin qiyməti → **$10**
- **CTR(Click-Through Rate)** — reklamı görənlərin neçə faizi basdı → **2%** (yəni 0.02)
- **CR(Conversion Rate)** — basanların neçə faizi aldı → **2.5%** (yəni 0.025)

Bu dördü bir-birinə bağlıdır: CPA = CPM, CTR və CR-dən hesablanır:
```
CPA = CPM / (1000 × CTR × CR)        10 / (1000 × 0.02 × 0.025) = $20 ✅
```
CPA-nı endirmək üçün 3 rıçaq var — və **elandakı agentlər məhz bunlardır**:

| Rıçaq | Nəyi dəyişir | Elanda kim edir |
|---|---|---|
| CPM ↓ | düzgün auditoriya, targeting | "аудитории и таргетинг" agenti |
| CTR ↑ | daha yaxşı şəkil / video / mətn | "креативы" + **Video OS** |
| CR ↑ | daha yaxşı landing səhifə | "лендинги" agenti |

Məs.: CTR 2% → 3% olsa, CPA $20 → **$13.3**. Heç büdcəyə toxunmadan.

## 4. A/B test
**Nədir:** eyni anda iki variant işə salırsan: **A** (hazırkı, köhnə) və **B** (yeni ideya). Gələn trafik **təsadüfi** yarı-yarıya bölünür: hər yeni adam ya A-nı, ya B-ni görür. İki variant arasında **yalnız bir şey** fərqlənir. Hansının yaxşı olduğunu fikir yox, **rəqəm** deyir.

**Niyə "eyni anda" və "təsadüfi"?**
- Bu həftə A-nı, gələn həftə B-ni göstərsən, fərq variantdan yox, **həftədən** ola bilər (bayram, maaş günü, hava, rəqibin endirimi).
- A-nı mobil istifadəçilərə, B-ni kompüterdəkilərə göstərsən, fərq **auditoriyadan** ola bilər.
- Təsadüfi bölmə iki qrupu "orta hesabla eyni" edir → qalan yeganə fərq variantın özüdür.

**Qaydalar (hər birinin səbəbi ilə):**
1. **Bir dəyişən:** yalnız başlıq və ya yalnız video. Həm başlığı, həm videonu dəyişsən və B qazansa — hansının işlədiyini bilmirsən, növbəti testə heç nə öyrənmədən keçirsən.
2. **Metriki əvvəlcədən seç:** test başlamazdan yazırsan: "əsas metrik CR-dir". Sonra 10 metrikə baxıb B hansında qabaqdadırsa onu seçmək = özünü aldatmaq: 10 metrikdən birində təsadüfən "fərq" çıxması çox asandır.
3. **Kifayət qədər data:** az data-da təsadüf böyük görünür. Məs.: A — 20 klikdən 1 alış (5%), B — 20 klikdən 2 alış (10%) → "B 2 qat yaxşıdır!" Amma bu sadəcə **1 əlavə adamdır**. Nə qədər data lazım olduğu test başlamazdan hesablanır (aşağıda).
4. **Erkən dayandırma yoxdur (peeking):** hər saat baxıb B qabaqda olan ilk anda "bitirdik" desən, gec-tez təsadüfi bir sıçrayışda dayanacaqsan → səhv qərar. Müddət və data həcmi əvvəlcədən təyin olunur, o həddə çatana qədər qərar verilmir.
5. **Ən azı tam bir həftə:** insanlar həftə içi və həftə sonu fərqli davranır. Test 2–3 gündə bitsə, həftənin yalnız bir hissəsini ölçmüş olursan.

**Statistik əhəmiyyət — nümunə:**
| | Klik | Konversiya | CR |
|---|---|---|---|
| A | 2 000 | 50 | 2.5% |
| B | 2 000 | 70 | 3.5% |

B "+40% yaxşı" görünür (3.5 ÷ 2.5 = 1.4). Sual budur: **bu fərq həqiqidir, yoxsa təsadüf?**

**Hesab addım-addım (iki nisbət z-testi):**
1. Ümumi CR (iki variant birlikdə): (50 + 70) ÷ (2 000 + 2 000) = 120 ÷ 4 000 = **3%**
2. Standart xəta — "təsadüfi tərpənmənin" normal ölçüsü: √(0.03 × 0.97 × (1/2 000 + 1/2 000)) ≈ **0.0054** (≈ 0.54 faiz bəndi)
3. z = fərq ÷ standart xəta = (0.035 − 0.025) ÷ 0.0054 ≈ **1.85**
4. z = 1.85 → **p ≈ 0.06**

Mənası: fərq (1 faiz bəndi) adi təsadüfi tərpənmədən cəmi 1.85 dəfə böyükdür. 95% əminlik üçün ən azı **≈ 1.96** lazımdır (p < 0.05). **Çatmır** → bu fərq hələ **təsadüf ola bilər** → testi davam etdir, daha çox data topla.

**Data artanda nə olur:** eyni CR-lər (2.5% və 3.5%) hər variantda **3 000 klikdə** alınsaydı: z ≈ 2.27, **p ≈ 0.02** → artıq əhəmiyyətlidir. Fərq eyni qaldı, amma data çoxaldıqca onun təsadüf olma ehtimalı azalır.

**Nə qədər data lazımdır (təxmini, 95% əminlik və 80% güclə):**
| Tutmaq istədiyin fərq | Hər variantda lazım olan klik |
|---|---|
| CR 2.5% → 3.5% (böyük fərq) | ≈ 4 600 |
| CR 2.5% → 2.75% (kiçik fərq) | ≈ 64 000 |

Fərq nə qədər kiçikdirsə, onu təsadüfdən ayırmaq üçün bir o qədər çox data lazımdır.

**p-value sadə dillə:** "Əgər əslində A ilə B arasında heç bir fərq yoxdursa, bu qədər (və ya daha böyük) fərqi sırf təsadüfən görmək ehtimalı."
- p = 0.06 → fərq olmasa belə, belə nəticəni 100 testdən ~6-da görərdin. Az deyil.
- p < 0.05 → 100-dən 5-dən az → "çox güman ki, həqiqi fərqdir".
- p-value **fərqin nə qədər böyük olduğunu demir**, yalnız təsadüf olma ehtimalını deyir. Kiçik p + kiçik fərq = həqiqi, amma biznes üçün əhəmiyyətsiz ola bilər.

**Test bitəndə 3 mümkün nəticə:**
| Nəticə | Nə edirsən |
|---|---|
| **B qazandı** (p < 0.05, B daha yaxşı) | B-ni hamıya göstər; yeni "A" artıq B-dir |
| **A qazandı** (p < 0.05, A daha yaxşı) | A qalır; B-nin niyə uduzduğunu yaz |
| **Fərq yoxdur** (p ≥ 0.05) | Bu da nəticədir: "bu dəyişiklik təsir etmir" → daha ucuz/sadə variantı saxla, növbəti hipotezə keç |

## 5. Eksperiment dövrü (pilotun məqsədi)
```
Hipotez → İşə salma → Metrik → Qərar → Yeni hipotez → ...
```
**Əsas fikir:** marketing təxmin oyunu deyil, ardıcıl eksperimentlərdir. Hər dövr bir suala cavab verir və növbəti sualı doğurur. Uduzan test də faydalıdır — nəyin işləmədiyini öyrədir.

| Addım | Nümunə |
|---|---|
| **Hipotez** | "Video kreativ statik şəkildən CTR-i artıracaq, çünki auditoriya gəncdir" |
| **İşə salma** | A = şəkil, B = video; büdcə $500/variant; 7 gün |
| **Metrik** | CTR, CPA; p-value |
| **Qərar** | B qazandı (p < 0.05) → B-ni saxla; uduzdu → səbəbini yaz |
| **Yeni hipotez** | "İlk 3 saniyədə qiymət göstərən video CR-i artıracaq" |

### Addımlar ətraflı

**1. Hipotez** — yoxlanıla bilən fərziyyə. Yaxşı hipotezin formatı:
> "Əgər **[nəyi dəyişsək]**, **[hansı metrik]** **[nə qədər]** dəyişəcək, çünki **[səbəb]**."

- ❌ Pis: "Video daha yaxşıdır." (nədə yaxşı? necə ölçəcəyik?)
- ✅ Yaxşı: "Əgər statik şəkli videoya dəyişsək, CTR 2%-dən ən azı 2.5%-ə qalxacaq, çünki auditoriya 18–25 yaşlıdır və videoya daha çox reaksiya verir."

"Çünki" hissəsi vacibdir: test uduzsa, auditoriya haqqında fikrini düzəldirsən.

**2. İşə salma** — testin "müqaviləsi" əvvəlcədən yazılır:
- variantlar: A = şəkil, B = video (qalan hər şey eyni: mətn, auditoriya, landing)
- trafik: 50 / 50, təsadüfi
- büdcə: $500 / variant
- müddət: 7 gün (tam həftə)
- əsas metrik: CTR; köməkçi metrik: CPA
- dayandırma qaydası: 7 gün bitənə qədər qərar yoxdur

**3. Metrik** — data toplanır, hər variant üçün CTR, CPA və p-value hesablanır. Qərar **əsas metrikə** görə verilir. Köməkçi metrik "qoruyucu"dur: məs. CTR artıb, amma CPA kəskin pisləşibsə — klik gəlir, alış gəlmir → bu qələbə deyil.

**4. Qərar** — yuxarıdakı 3 nəticədən biri. Hər halda **səbəb yazılır**: "B qazandı, çünki …" / "B uduzdu, ehtimalən çünki …". Bu qeydlər komandanın yaddaşıdır: eyni səhv testi bir də təkrarlamırsan.

**5. Yeni hipotez** — nəticədən çıxır:
- Video qazandısa → "İlk 3 saniyədə qiyməti göstərən video CR-i artıracaq" (qazananı daha da yaxşılaşdır).
- Video uduzdusa → "Problem formatda deyil, mesajdadır: endirimi vurğulayan şəkil CTR-i artıracaq".

Elanda: "Замкнуть цикл «гипотеза — запуск — метрики — новый эксперимент»". Yəni agentlər bu dövrü **avtomatik** fırlatmalıdır, sən isə nəticəyə və qərarlara cavabdehsən.

**Kim nə edir:**
| Agentlər (avtomatik) | Sən (insan) |
|---|---|
| variant yaradır (kreativ, landing, auditoriya) | hansı hipotezlərin yoxlanacağını təsdiqləyirsən |
| testi işə salır, büdcəni bölür | büdcə və risk limitlərini qoyursan |
| metrikləri toplayır, p-value hesablayır | nəticəni yoxlayır, qərarı təsdiqləyirsən |
| növbəti hipotezi təklif edir | brend, hüquqi və etik sərhədlərə cavabdehsən |

## 6. Data modelinə necə çevrilir (8-ci addım üçün)
```
projects     (müştəri / brend)
  └ experiments  (hipotez, metrik, status: draft → running → done, qərar)
       └ variants    (A, B: kreativ, landing, auditoriya)
            └ metrics     (gün üzrə: impressions, clicks, conversions, spend, revenue)
```
Əlaqə: bir project → çox experiment; bir experiment → çox variant (adətən 2); bir variant → çox `metrics` sətri (hər gün bir).

**Hər cədvəl nəyi saxlayır:**
| Cədvəl | Nədir | Əsas sahələr |
|---|---|---|
| `projects` | müştəri / brend; hər şey ona aiddir | `id`, `name` |
| `experiments` | bir hipotez = bir eksperiment | `id`, `project_id`, `hypothesis`, `primary_metric` (məs. `ctr`), `status`, `decision`, `started_at`, `ended_at` |
| `variants` | eksperimentin A, B variantları | `id`, `experiment_id`, `name` (`A` / `B`), `creative`, `landing_url`, `audience` |
| `metrics` | variantın **gündəlik xam** rəqəmləri | `variant_id`, `date`, `impressions`, `clicks`, `conversions`, `spend_cents`, `revenue_cents` |

`metrics`-də bir variant üçün bir gündə **bir sətir** olur: (`variant_id`, `date`) unikal olmalıdır — eyni günü iki dəfə yazmaq rəqəmləri ikiqat sayar.

**Status axını:**
- `draft` — hazırlanır, hələ pul xərclənmir
- `running` — trafik gedir, `metrics` hər gün yazılır
- `done` — bitdi, `decision` doldurulur (B qazandı / A qazandı / fərq yoxdur + səbəb)

**CPA, CTR, ROAS saxlanmır** — `metrics`-dən **hesablanır** (xam rəqəmlər saxlanır, nisbətlər hesablanır). Səbəbi 2-dir:
1. **Ziddiyyət:** `clicks` düzəldilsə (məs. bot klikləri silindi), saxlanmış CTR köhnə qalır → bazada iki "həqiqət" olur.
2. **Faizləri ortalamaq olmaz:**

| Gün | Göstərilmə | Klik | CTR |
|---|---|---|---|
| 1 | 1 000 | 50 | 5% |
| 2 | 9 000 | 90 | 1% |

- ❌ Səhv: (5% + 1%) ÷ 2 = **3%**
- ✅ Düz: (50 + 90) ÷ (1 000 + 9 000) = 140 ÷ 10 000 = **1.4%**

Ona görə həmişə **əvvəl xam rəqəmləri topla, sonra böl**.

**Hesablama nümunəsi (SQL):**
```sql
SELECT
  v.name,
  SUM(m.clicks)::float        / NULLIF(SUM(m.impressions), 0)  AS ctr,
  SUM(m.spend_cents)          / NULLIF(SUM(m.conversions), 0)  AS cpa_cents,
  SUM(m.revenue_cents)::float / NULLIF(SUM(m.spend_cents), 0)  AS roas
FROM variants v
JOIN metrics m ON m.variant_id = v.id
WHERE v.experiment_id = $1
GROUP BY v.name;
```
`NULLIF(..., 0)` sıfıra bölmənin qarşısını alır: hələ konversiya yoxdursa CPA = `NULL` olur, xəta yox.

Pul yenə **sentlə** (integer), bizim layihədəki kimi: $1 000 → `spend_cents = 100000`. Float-da `0.1 + 0.2 ≠ 0.3` problemi pul hesabını korlayır.

## Yadda saxla
- **CPA** = bir müştərinin qiyməti → əsas hədəf; **LTV > CPA** olmalıdır.
- CPA-nı 3 rıçaq endirir: auditoriya (CPM), kreativ (CTR), landing (CR) — elandakı agentlər bunlardır.
- A/B: bir dəyişən, əvvəlcədən metrik, kifayət qədər data, p < 0.05.
- Dövr: hipotez → işə salma → metrik → qərar → yeni hipotez.

---

# 7.1 — Reklam API-ləri (kodsuz, yalnız məntiq)

## 1. İyerarxiya — 3 səviyyə
| Səviyyə | Meta (Facebook / Instagram) | Google Ads | Burada nə qərar verilir |
|---|---|---|---|
| 0 | **Ad Account** (reklam hesabı) | **Customer** (hesab, ID: `123-456-7890`) | kimin pulu, valyuta |
| 1 | **Campaign** | **Campaign** | **məqsəd** (satış, lead, trafik) + büdcə |
| 2 | **Ad Set** | **Ad Group** | **kimə** (auditoriya, ölkə, yaş), **harada**, **nə vaxt**, büdcə |
| 3 | **Ad** | **Ad** (+ Search-də **keyword**-lər) | **nə göstərilir**: şəkil / video, mətn, link (**kreativ**) |

**Bənzətmə:** Campaign = qovluq (məqsəd), Ad Set = "kimə göstər" ayarı, Ad = konkret şəkil/video.
TikTok da eynidir: Campaign → Ad Group → Ad.

## 2. Bizim modelə necə uyğunlaşır
| Bizdə (7, addım 6) | Reklam platformasında |
|---|---|
| `experiments` | Campaign (və ya bir neçə Ad Set) |
| `variants` (A / B) | **auditoriya testi** → ayrı Ad Set · **kreativ testi** → eyni Ad Set-də ayrı Ad |
| `metrics` | API-dən gün üzrə çəkilən rəqəmlər |

Hər variantda platformanın ID-sini saxla (`meta_ad_id`, `google_ad_group_id`) → metrikləri geri bağlamaq üçün.

## 3. Hesabı bağlamaq — OAuth
Müştərinin reklam hesabında kampaniya yaratmaq üçün **onun icazəsi** lazımdır:
```
Müştəri "Connect Meta" basır → Meta login + "icazə ver" → bizə access token gəlir → token-i saxlayırıq
```
"Google ilə daxil ol" düyməsi kimi — sadəcə burada "mənim reklam hesabımı idarə et" icazəsidir.

| | Meta | Google Ads |
|---|---|---|
| Lazım olan | App + istifadəçi token-i | **Developer token** (bizim şirkətin) + OAuth **refresh token** (müştərinin) + Customer ID |
| Token ömrü | uzunömürlü ~60 gün → yeniləmə lazımdır | refresh token ilə yeni access token alınır |

**Təhlükəsizlik:** token = **müştərinin pulu**. DB-də **şifrələnmiş**, heç vaxt frontend-ə, log-a, git-ə, **agentin kontekstinə** (`service_role` kimi, 6.5).

## 4. Metrik çəkmək
| | Meta | Google Ads |
|---|---|---|
| Necə | **Insights API**: səviyyə (campaign / ad set / ad) + tarix aralığı | **GAQL** — SQL-ə bənzər sorğu dili |
| Gələn | impressions, clicks, **spend**, actions (konversiyalar) | `metrics.impressions`, `metrics.clicks`, `metrics.cost_micros`, `metrics.conversions` |

Diqqət ediləcək 4 şey:
1. **Pul formatı:** Google `cost_micros` → **1 000 000 = $1** (micros). Səhv bölsən → CPA milyon dəfə səhv. Bizdə qayda: sentə (integer) çevir.
2. **Rəqəmlər sonradan dəyişir:** konversiya bir neçə gün gec yazılır (adam bu gün klikləyir, 3 gün sonra alır) → hər gün **son 7–28 günü** yenidən çək və **upsert** et (`variant + tarix` üzrə — idempotent, 6.4 fikri).
3. **Rate limit:** API çox sorğuya "429 / gözlə" deyir → **retry + backoff** (6.4).
4. **Əsasən polling:** metrik üçün webhook yoxdur → **gündəlik cron job** (5-ci addımdakı `/schedule` fikri) metrikləri çəkir.

## 5. Konversiya haradan gəlir
Platforma "kim aldı"nı özü bilmir — ona **sən xəbər verirsən**:
- **Meta Pixel** (saytda JS kodu) + **Conversions API** (serverdən Meta-ya POST — gedən webhook kimi, 6.4)
- **Google conversion tracking** (tag + server import)

Agentin hazırladığı **landing** səhifədə bu kod olmalıdır — yoxsa CR və CPA **ölçülmür**.

## 6. Agentlər üçün qaydalar (pul işi!)
- Agent kampaniyanı **`PAUSED`** statusunda yaratsın → insan / qayda yoxlayıb **aktiv** etsin.
- **Büdcə limiti** kodda (agent $10 000 yaza bilməsin).
- Hər yazma əməliyyatı **log** olunsun (kim, nə, niyə — addım 10).
- Test üçün: Meta **sandbox / test ad account**, Google **test account** — real pul getmir.

## Yadda saxla
- **Campaign (məqsəd) → Ad Set / Ad Group (kimə) → Ad (nə)**.
- Bağlantı **OAuth token** ilə; token = pul → şifrələ, agentə vermə.
- Metriklər **gündəlik polling** + **upsert** (gec gələn konversiyalar), Google pulu **micros**.
- Agent **PAUSED** yaradır, büdcə limiti kodda.
