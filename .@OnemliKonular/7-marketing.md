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
**Nədir:** eyni anda iki variant (A və B), trafik təsadüfi yarı-yarıya bölünür, **yalnız bir şey** fərqlənir. Hansı yaxşıdır — rəqəm deyir.

**Qaydalar:**
1. **Bir dəyişən:** yalnız başlıq və ya yalnız video. İkisi birdən dəyişsə — nəyin işlədiyini bilmirsən.
2. **Əvvəlcədən metrik seç:** "CR-ə baxacağıq" (sonra uyğun olanı seçmək = aldatmaq).
3. **Kifayət qədər data:** az klikdə fərq təsadüf ola bilər.
4. **Erkən dayandırma:** hər saat baxıb "B qabaqdadır, bitirdik" demək → səhv qərar (peeking).

**Statistik əhəmiyyət — nümunə:**
| | Klik | Konversiya | CR |
|---|---|---|---|
| A | 2 000 | 50 | 2.5% |
| B | 2 000 | 70 | 3.5% |

B "+40% yaxşı" görünür. Amma hesablasaq (iki nisbət z-testi): z ≈ 1.85, **p ≈ 0.06** → 95% əminlik həddinə (p < 0.05) **çatmır**. Yəni bu fərq hələ **təsadüf ola bilər** → testi davam etdir, daha çox data topla.

**p-value sadə dillə:** "Əslində fərq yoxdursa, bu qədər fərqi təsadüfən görmək ehtimalı." 0.05-dən kiçik → "çox güman ki, həqiqi fərqdir".

## 5. Eksperiment dövrü (pilotun məqsədi)
```
Hipotez → İşə salma → Metrik → Qərar → Yeni hipotez → ...
```
| Addım | Nümunə |
|---|---|
| **Hipotez** | "Video kreativ statik şəkildən CTR-i artıracaq, çünki auditoriya gəncdir" |
| **İşə salma** | A = şəkil, B = video; büdcə $500/variant; 7 gün |
| **Metrik** | CTR, CPA; p-value |
| **Qərar** | B qazandı (p < 0.05) → B-ni saxla; uduzdu → səbəbini yaz |
| **Yeni hipotez** | "İlk 3 saniyədə qiymət göstərən video CR-i artıracaq" |

Elanda: "Замкнуть цикл «гипотеза — запуск — метрики — новый эксперимент»". Yəni agentlər bu dövrü **avtomatik** fırlatmalıdır, sən isə nəticəyə və qərarlara cavabdehsən.

## 6. Data modelinə necə çevrilir (8-ci addım üçün)
```
projects     (müştəri / brend)
  └ experiments  (hipotez, metrik, status: draft → running → done, qərar)
       └ variants    (A, B: kreativ, landing, auditoriya)
            └ metrics     (gün üzrə: impressions, clicks, conversions, spend, revenue)
```
CPA, CTR, ROAS **saxlanmır** — `metrics`-dən **hesablanır** (xam rəqəmlər saxlanır, nisbətlər hesablanır).
Pul yenə **sentlə** (integer), bizim layihədəki kimi.

## Yadda saxla
- **CPA** = bir müştərinin qiyməti → əsas hədəf; **LTV > CPA** olmalıdır.
- CPA-nı 3 rıçaq endirir: auditoriya (CPM), kreativ (CTR), landing (CR) — elandakı agentlər bunlardır.
- A/B: bir dəyişən, əvvəlcədən metrik, kifayət qədər data, p < 0.05.
- Dövr: hipotez → işə salma → metrik → qərar → yeni hipotez.
