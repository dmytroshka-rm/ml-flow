# Фаза 5 — Детальний план реалізації «Порівняння, історія, поліровка, деплой» (v3, після рев'ю)

> **Принцип фази — глибина навчання й коректність понад легкість реалізації.** Скрізь, де була розвилка «простіше» vs
> «глибше вчить / коректніше», обрано друге. Порівняння дає **повне** редагування гіперпараметрів на слот; CSV — **повний
> RFC-4180** парсер + **правильне кодування ознак** (one-hot/ordinal, НЕ LabelEncoder для X); світла тема — **повна**;
> CSV у воркер — **register-once копією** (без detach-пастки).

Мета: закрити продукт — режим **порівняння**, **історія**, **CSV**, поліровка (світла тема, мобільний, `/about`,
favicon/мета, PNG, перф) і **деплой-готовність**. Це остання фаза плану `docs/`.

Ф5 — **широка й різнорідна**: 5 незалежних треків (A–E). Головний принцип реалізації — **переюз, а не форк** (порівняння
переюзає `buildSpec`/`engine.run`/viz; історія — `encodeState`/URL; CSV — генерична гілка `runner`). Нового обчислювального
ядра фаза не додає.

---

## Наскрізні інваріанти Фази 5

**M1. Без бекенду (інваріант 1).** Порівняння/історія/CSV — 100% клієнтські. Історія — `localStorage`; CSV парситься в JS.
**M2. Двигун — один слот; порівняння тренує ПОСЛІДОВНО** з `runId`-guard (stale-результат не пише).
**M3. Метрики рахує sklearn (інваріант 5).** Таблиця порівняння й історія зберігають **готові** метрики; JS форматує/підсвічує.
**M4. Реєстр статичний; CSV — РАНТАЙМ поза `DATASETS`** (`csvStore`). runner отримує CSV через `kind:'csv'` — гілка за `kind`, без algo-розгалужень (K1).
**M5. runner CSV-гілка генерична** — лише реконструює `X,y,names`.
**M6. Стор на фічу:** `compareStore`, `historyStore` (persist+version), `csvStore`.
**M7. Світла тема — семантичні CSS-токени** (не хардкод; не `dark:`-дублі), обидві теми першокласні.
**M8. Деплой статичний; `base`/`basename` конфігуровані; SPA-fallback реальний** (postbuild `dist/index.html`→`dist/404.html` + Vercel/Netlify конфіги). Live-push — дія користувача.
**M9. TS strict, українська UI, colorblind-safe, Radix.** `Date.now()` дозволено (браузерний код історії).

---

## Треки й порядок

```
A. /compare   B. /history   C. CSV (kind:'csv')   D. Поліровка (тема остання)   E. Деплой-готовність
Порядок: A → B → C → D → E. Кожен трек самодостатній; тести й ручний чекліст — наприкінці кожного.
```

---

## ТРЕК A — Порівняння `/compare`

### A.1 `compareStore` (контракт — рев'ю A1/A2/A4)
```ts
interface CompareSlot {
  id: string                         // не index (рев'ю A1)
  algorithmId: string
  params: Record<string, unknown>
  status: 'idle' | 'dirty' | 'running' | 'done' | 'error' | 'cancelled'
  currentSpecHash: string            // хеш поточного spec слота
  lastRunSpecHash?: string           // хеш того, що дав result → детект «застаріло» (рев'ю A2)
  result?: RunResult
  error?: RunError
}
interface CompareState {
  datasetId; datasetParams; datasetRandomState; preprocessing; split; featureX; featureY; useAllFeatures
  task: TaskType; slots: CompareSlot[]   // до 4
  addSlot(algorithmId); removeSlot(id); setSlotParams(id, params)
  markSlotDirty(id); markAllDirty()      // shared-зміна → всі dirty; param слота → лише цей (рев'ю A1/A2)
  runSlot(id): Promise<void>; runAllDirty(): Promise<void>   // рев'ю A1
  seedFromPlayground(core)
}
```

### A.2 Послідовне тренування + generation-guard (рев'ю A3/A4)
```ts
let compareRunId = 0
function invalidateCompareRuns() { compareRunId++ }   // shared-зміна/новий склад слотів

async function runAllDirty() {
  const runId = ++compareRunId
  for (const slot of dirtySlotsSnapshot()) {
    if (runId !== compareRunId) return                // витіснено новішим
    setStatus(slot.id, 'running')
    try {
      const res = await engine.run(buildSpecForSlot(slot))
      if (runId !== compareRunId) return              // stale — не писати (рев'ю A3/A4)
      setResult(slot.id, res)                         // lastRunSpecHash = currentSpecHash
    } catch (e) {
      if (isCancelled(e)) { setStatus(slot.id, 'idle'); return }   // явний branch (рев'ю A3)
      setError(slot.id, e)
    }
  }
}
```
**Переюз `buildSpec`:** синтетичний `PlaygroundStateCore` (спільні поля + `algorithmId`/`params` слота) → наявний `buildSpec`.
Авто-ран dirty-слотів (дебаунс, гейт `cost`); slow-слоти — ручний.

### A.3 UI + таблиця
- `CompareTopBar` — спільні датасет+передобробка (пишуть у стор, `markAllDirty`).
- `CompareColumn` — **повна панель гіперпараметрів** (`ParamPanel`, згортається; рішення 3), міні-графік
  (`DecisionBoundaryPlot`/`RegressionPlot`); бейдж **«застаріло»**, якщо `currentSpecHash !== lastRunSpecHash` (рев'ю A2).
- `CompareTable` (рев'ю A5/A6): рядки = **union ключів метрик УСПІШНИХ слотів** (не intersection усіх); невдалий слот → «—».
  Підсвітка кращого-в-рядку за `METRIC_META[key].direction` (див. Контракти).
- **Зміна task датасета (рев'ю A7):** несумісні слоти → скидаються на дефолтний алгоритм нового task (з confirm), `markAllDirty`.
- «+ Порівняти» у плейграунді → `seedFromPlayground(core)` + navigate.

---

## ТРЕК B — Історія `/history`

### B.1 `historyStore` (zustand `persist`, контракт — рев'ю B1/B4/B6)
```ts
interface HistoryEntry {
  id: string; version: 1; ts: number
  algorithmId; algorithmName; datasetId; datasetName
  datasetKind: 'builtin' | 'generator' | 'csv'; csvFingerprint?: string   // рев'ю B2/P0-restore
  qs: string                                   // encodeState — відновлення
  metrics: Record<string, number>              // УСІ скалярні метрики (рев'ю B1)
  primaryMetricKey: string; primaryMetricValue: number
  pinned: boolean
}
// Caps (рев'ю B4): maxTotal 250, maxPinned 50, maxUnpinned 200 — викид найстарішого НЕзакріпленого.
// persist: { name:'ml-flow:history', version:1, migrate, partialize } + hydrate-валідація (algo/dataset існують, метрики finite, qs декодується).
```

### B.2 Запис / відновлення (рев'ю B2/B3/B5)
- **Запис — дебаунс 1500 мс після осідання рану** (рев'ю B3): журналюється лише стан, що лишався поточним 1.5 с — крутіння
  слайдера не флудить, але кожен distinct-стан-де-зупинився лишається.
- **Dedup-ключ:** `` `${algorithmId}|${datasetKind}|${csvFingerprint ?? datasetId}|${qs}` `` (рев'ю B2) — проти останнього запису
  і проти запису, спричиненого самим `restore` (не дублювати).
- **Відновлення:** `buildRestoreUrl(entry): string` (стор **не** навігує — рів'ю B5); компонент робить `navigate(url)`.
- **CSV-записи після reload (рев'ю P0-restore, рішення A+fingerprint):** runtime-CSV не персиститься (IndexedDB — відкладено,
  опційно). Тому CSV-запис має `csvFingerprint`; при відкритті:
  - якщо у `csvStore` вже завантажено файл із тим самим fingerprint → відновлюється повноцінно;
  - інакше — запис позначено «потребує повторного завантаження», restore відкриває плейграунд із банером
    «CSV-датасет не збережено між сесіями — завантаж той самий файл повторно».
- **UI:** таблиця (час/алго/датасет/головна метрика; diff-параметрів у тултіпі), фільтр за алгоритмом, ★-pin, видалити.

---

## ТРЕК C — CSV `kind:'csv'` (найризиковіший блок)

### C.1 Парсер (повний RFC-4180, стейт-машина) — рев'ю C1/C2/C5
`lib/csv.ts` `parseCsv(text, opts)`:
- Лапки навколо полів, екрановані `""`, коми **й переноси рядків усередині** лапок, CRLF/LF, **strip UTF-8 BOM**, останній
  рядок без `\n`. Помилки: незакрита лапка, неоднакова довжина рядків.
- **Заголовок (рев'ю C2):** за замовч. перший рядок = заголовок; майстер має тумблер «немає заголовка → згенерувати `col_1..n`».
- **Numeric-детект (рев'ю C5):** колонка числова ⇔ кожне непорожнє значення проходить `Number(trim)` і `Number.isFinite`
  (**не** `parseFloat` — `"12abc"` відхиляється).
- **Явно НЕ підтримується у Ф5 (рев'ю C1, чесно документуємо):** `;`-роздільник, TSV, десяткова кома, інші кодування (крім UTF-8),
  коментарі. Ліміти: ≤5000 рядків, ≤50 ознак (після target), ≤5 МБ файл.

### C.2 Майстер (Radix Dialog) → `csvStore` — рев'ю C3/C4/C6
- Крок 1: файл → парс → прев'ю + звіт валідації.
- Крок 2: **цільова колонка** + **тип задачі**; для кожної ознаки — включити/ігнорувати/кодувати.
- **Пропущені значення (рев'ю C3, без імпутера у Ф5):** порожня/`NaN`/`Inf` цільова → помилка; порожня числова ознака → помилка
  зі звітом рядок/колонка; порожня категоріальна → лише якщо користувач обрав кодування (категорія `__missing__`).
- **Кодування (рев'ю C4 — методологічно правильно):**
  - **ознаки:** `ignore` | **one-hot** (кардинальність ≤20) | **ordinal** (advanced, з попередженням про хибний порядок).
    `LabelEncoder` для X **не використовуємо** (він для target). One-hot — дефолт для номінальних.
  - **ціль класифікації:** нечислова → `LabelEncode y` з мапою класів (`targetClasses`).
- **Валідація цілі (рев'ю C6):** regression → числова finite; classification → 2 ≤ класів ≤ `min(50, nRows)`, warn при >20,
  один клас → помилка; попередження про рідкісний клас (стратифікація спліту може не спрацювати).
- Результат → `csvStore.setDataset(CsvRuntimeDataset)` (див. Контракти). `DatasetPanel` показує «📄 Мій CSV» додатково до реєстрових.

### C.3 Двигун + runner — register-once **копією** (рев'ю P0-y/P0-detach/C7)
- **Протокол (окремі X та y — рев'ю P0-y):**
  ```ts
  type RegisterCsv = {
    type: 'REGISTER_CSV'; token: string
    xBuffer: ArrayBuffer; nRows: number; nFeatures: number
    yBuffer: ArrayBuffer; yDtype: 'float64' | 'int32'
    task: 'classification' | 'regression'; featureNames: string[]; targetName: string; targetClasses?: string[]
  }
  // Інваріанти: x.length===nRows*nFeatures; y.length===nRows; featureNames.length===nFeatures
  type FromWorker |= { type:'CSV_REGISTERED'; token: string }
  ```
- **Без transfer (рев'ю P0-detach):** шлемо **structured-clone копію** (без transfer-list) — матриця ≤2 МБ, тож копія дешева,
  а канонічний буфер у клієнта **не detach-иться**. Клієнт тримає `csvRegistry: Map<token, canonical>` для ре-реєстрації.
- **Ре-реєстрація після рестарту:** `run(spec)` із `kind:'csv'` для невідомого воркеру токена спершу шле `REGISTER_CSV`, тоді `TRAIN`.
- **Token lifecycle (рев'ю C7):** `token = 'csv:'+uuid`. **Новий токен** при: новому файлі / зміні цільової колонки / складу
  ознак / стратегії кодування / task. `featureX/Y/useAllFeatures` токен **не** міняють. Заміна → `UNREGISTER_CSV { token }` (звільнити Python-глобал).
- `runner.build_dataset` гілка `kind=='csv'`: читає `__datasets__[token] = (X.reshape(nRows,nFeatures), y, names)`. Генерично (M5).
- **2D-межа (рев'ю C8):** переюз наявної логіки — межу малюємо **лише коли тренувальних ознак рівно 2** (`useAllFeatures=false`
  на 2 обраних). При `useAllFeatures=true` і `nFeatures>2` межі немає (як для builtin — чесно, без «фіксуємо на медіані»).

---

## ТРЕК D — Поліровка

### D.1 Світла тема (M7) — рев'ю D1/D2/D3/D4
- `index.css` токени — **space-separated RGB-трійки** (для `<alpha-value>`):
  ```css
  :root { --bg: 248 250 252; --surface: 255 255 255; --surface-2: 241 245 249;
          --border: 226 232 240; --text: 15 23 42; --muted: 100 116 139; --accent: 37 99 235; }
  .dark { --bg: 2 6 23; --surface: 15 23 42; --surface-2: 30 41 59;
          --border: 30 41 59; --text: 248 250 252; --muted: 148 163 184; --accent: 96 165 250; }
  ```
- `tailwind.config` colors: `surface: 'rgb(var(--surface) / <alpha-value>)'` тощо.
- **Механічний пас по ВСІХ компонентах** + grep-аудит стрей-кольорів (рев'ю D2):
  `rg 'gray-|slate-|zinc-|neutral-|stone-|(bg|text|border|ring|fill|stroke|from|to|divide|placeholder|shadow)-(black|white)'`
  → замінити на токени; allowlist свідомих винятків. Не забути `hover:/focus:/ring/divide/placeholder/disabled/gradient/shadow/fill/stroke`.
- **No-flash (рев'ю D4):** інлайн-скрипт у `<head>` **до** бандла ставить `.dark` за `localStorage`/`prefers-color-scheme`.
- **Перевірка (рев'ю D3):** WCAG AA для тексту (axe на `/`,`/playground`,`/compare`,`/history`,`/about`) + світло/темні скриншоти цих 5 роутів.

### D.2 Мобільний фолбек (рев'ю D5)
- `/playground` grid → `<lg` вертикальний стек (Дані/Параметри → Графік → Теорія).
- `/compare` → колонки у горизонтальний скрол / картки на `<lg`; таблиця метрик — responsive.
- `/history` → таблиця стає списком карток; фільтри доступні.
- **CSV-майстер** → діалог на всю ширину viewport; прев'ю-таблиця скролиться горизонтально; кнопки-футер sticky.
- Хедер-навігація згортається.

### D.3 `/about` + D.4 favicon/мета/PNG/перф
- `/about`: що таке ML Flow, як працює (Pyodide/WASM/sklearn у браузері, без бекенду), стек, інваріанти, ліцензія, лінк на репо.
- `index.html`: inline SVG-favicon, `<meta description>`, OG-теги, стабільний `<title>`.
- PNG-експорт — перевірити на кожному типі графіка (уже в `plotlyConfig`).
- Перф: `React.lazy` роут-компоненти (`Playground`/`Compare`/`Learn*`/`About`); головний чанк без plotly; орієнтовний Lighthouse ≥85 (десктоп, без Pyodide-буту).

---

## ТРЕК E — Деплой-готовність (рев'ю E1–E4, P0-deploy)

- `vite.config`: `const base = process.env.BASE_PATH ?? '/'` (GH Pages project page → `/ml-flow/`; Vercel/Netlify/root → `/`).
- `react-router` `basename = baseToBasename(base)` (рев'ю E3): `'/ml-flow/'` → `'/ml-flow'`; `'/'` → `'/'`.
- **SPA-fallback (рев'ю E1) — postbuild-копія ЗІБРАНОГО index.html:**
  ```js
  // scripts/copy-404.mjs → package build: "tsc -b && vite build && node scripts/copy-404.mjs"
  copyFileSync('dist/index.html', 'dist/404.html')   // з правильними hashed-asset-шляхами
  ```
  + `vercel.json` (rewrites на `/index.html`) + `public/_redirects` (`/* /index.html 200`).
- `git init` + `.gitignore`; `gh-pages` devDep + `npm run deploy`; **README.md** (скрипти, покрокові інструкції GH Pages/Vercel/Netlify).

---

## Контракти (дописано за рев'ю §8)

```ts
// 8.1 CSV runtime dataset (csvStore)
interface CsvRuntimeDataset {
  token: string; task: 'classification' | 'regression'
  nRows: number; nFeatures: number; x: Float64Array; y: Float64Array | Int32Array
  featureNames: string[]; targetName: string; targetClasses?: string[]
  featureEncodings: Record<string, 'numeric' | 'onehot' | 'ordinal' | 'ignored'>
  fingerprint: string                 // hash(fileText + target + includedCols + encodings + task)
}

// 8.4 Compare — див. CompareSlot вище (id, status з 'dirty'/'cancelled', currentSpecHash/lastRunSpecHash, runId-guard)
// 8.5 History — див. HistoryEntry вище (version, metrics повні, csvFingerprint, dedupKey algo|kind|fp|qs)

// 8.6 Metric meta (порівняння: напрямок підсвітки + формат) — рев'ю A6
const METRIC_META: Record<string, { direction: 'max' | 'min'; format: 'percent' | 'decimal' }> = {
  accuracy:{direction:'max',format:'percent'}, f1_macro:{direction:'max',format:'percent'},
  precision_macro:{direction:'max',format:'percent'}, recall_macro:{direction:'max',format:'percent'},
  roc_auc:{direction:'max',format:'decimal'}, r2:{direction:'max',format:'decimal'},
  rmse:{direction:'min',format:'decimal'}, mae:{direction:'min',format:'decimal'}, mse:{direction:'min',format:'decimal'},
  silhouette:{direction:'max',format:'decimal'}, davies_bouldin:{direction:'min',format:'decimal'},
}
```

---

## Тести (розширено за рев'ю §7)

- **compareStore:** послідовність (ніколи не паралельно); stale-результат не пишеться (runId-guard); ретрен лише dirty-слота;
  shared-зміна → всі dirty; невдалий слот → «—» у таблиці; **union успішних** ключів (не intersection); task-зміна скидає слоти.
- **historyStore:** dedup `algo|kind|fp|qs` (не лише qs); restore не створює дубль; pinned-overflow (250/50/200); міграція старих записів;
  CSV-запис без завантаженого файлу → «потребує повторного завантаження».
- **csv parser:** перенос у лапках; екрановані `""`; strip BOM; незакрита лапка → error; неоднакова довжина → error; останній рядок без `\n`;
  CRLF і LF; порожня ціль → error; `NaN`/`Inf` → error; `"12abc"` не число.
- **csv encode/validate:** one-hot (≤20); ordinal-warn; target LabelEncode-мапа; regression нечислова ціль → error; classification <2 класів → error.
- **REGISTER_CSV (мок-воркер):** xBuffer/yBuffer правильних довжин; **канонічна копія не detach-иться** (client-буфер лишається живим); ре-реєстрація після `hardRestart`;
  новий токен при зміні складу ознак; невідомий токен без кешу → зрозуміла помилка.
- **buildSpec:** CSV → `spec.dataset.kind==='csv'` + token/features.
- **runner smoke (локально sklearn):** `build_dataset kind:'csv'` (мок-глобал) → CSV-класифікація і CSV-регресія дають метрики; one-hot-матриця тренується.
- **deploy:** білд із `BASE_PATH=/ml-flow/` дає asset-шляхи під `/ml-flow/`; `dist/404.html` створюється й містить `/ml-flow/assets/`;
  `vercel.json`/`public/_redirects` присутні; **окремий static-сервер без SPA-fallback** віддає 404.html для deep-route.
- **bundle/перф:** головна без plotly; роути — окремі lazy-чанки.
- **E2E (headless, base-path білд):** порівняння 3 алго на moons → таблиця + підсвітка кращого F1 + редагування C у слоті ретренить лише його;
  CSV (синтетичний із лапками/комами-в-полях) → train → метрики; історія: ран → запис (після 1.5с) → restore; світла тема без «поламаного» вигляду; deep-route.

---

## Гострі кути (перевіряй себе)

1. Порівняння — послідовно + `runId`-guard; cancelled → idle, не error (рев'ю A3/A4).
2. Таблиця — **union успішних** ключів, невдалий слот «—»; підсвітка за `METRIC_META.direction` (рев'ю A5/A6).
3. Слот «застаріло» за `currentSpecHash !== lastRunSpecHash` (рев'ю A2).
4. Історія — дебаунс 1.5с + dedup `algo|kind|fp|qs`; restore не дублює; pinned-overflow політика (рев'ю B2/B3/B4).
5. Історія — стор повертає URL, навігує компонент (рев'ю B5); persist має `version`+`migrate`+hydrate-валідацію (рев'ю B6).
6. CSV-restore після reload: fingerprint-match → відновлення, інакше банер «завантаж файл повторно» (рев'ю P0-restore).
7. CSV-протокол: **окремі xBuffer/yBuffer** + інваріанти довжин (рев'ю P0-y); **копія, не transfer** (рев'ю P0-detach); token-lifecycle (рев'ю C7).
8. CSV-кодування: ознаки — one-hot/ordinal (НЕ LabelEncoder); ціль класифікації — LabelEncode (рев'ю C4). Пропущені → error/`__missing__` (рев'ю C3).
9. CSV numeric — `Number(trim)`+finite, не `parseFloat` (рев'ю C5). Header — обов'язковий/тумблер (рев'ю C2). Не-підтримка задокументована (рев'ю C1).
10. 2D-межа для CSV — лише коли тренувальних ознак рівно 2 (рев'ю C8).
11. Тема — токени space-RGB, no-flash-скрипт, grep-аудит, axe/скриншоти (рев'ю D1–D4). Мобільний — усі нові роути+майстер (рев'ю D5).
12. Деплой — postbuild `dist/index.html`→`dist/404.html` (не raw public — рев'ю E1); `base` через env, `basename` нормалізований (рев'ю E2/E3);
    `npx serve -s` **не** доводить GH Pages fallback — окремий static-сервер + Playwright (рев'ю E4).

---

## Мапа критеріїв приймання (10-roadmap Ф5) + режим закриття (рев'ю P0-deploy)

Фаза закривається у **двох режимах** (чесно розведено):

| Критерій | Трек | Режим |
|---|---|---|
| Порівняння SVM/RF/KNN на moons: 3 межі + таблиця, кращий F1 підсвічено | A | **implementation-closed** |
| Свій CSV (≤5000) вантажиться, тренується, показує метрики | C | **implementation-closed** |
| Повний user journey (00-vision) вручну — без багів | A–E | **implementation-closed** |
| Продукт задеплоєний, лінк працює з чистого браузера | E | **live-deployed** — потребує push користувача |

- **Deploy-ready (моя частина):** усі гейти зелені; `base`/`basename`; `dist/404.html`+`vercel.json`+`_redirects`; README; локально
  перевірено base-path білд і deep-route через static-сервер без SPA-fallback.
- **Live-deployed (дія користувача):** push у його remote + хостинг → production URL відкривається з чистого браузера, deep-refresh
  `/compare`,`/history`,`/about` працює. Тільки тоді останній критерій роадмепу вважається виконаним.

---

## Definition of Done Ф5

1. `tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` (та `BASE_PATH=/ml-flow/ build`) — зелені.
2. Static-сервер **без** SPA-fallback віддає `dist/404.html` для `/compare`,`/history`,`/about`; base-path deep-route 200.
3. E2E: порівняння (таблиця+підсвітка+ретрен-слота); CSV train; історія запис/restore; світла тема; мобільний стек.
4. Bundle: головна без plotly; роути lazy; Lighthouse perf ≥85 (десктоп, без Pyodide-буту).
5. `README.md` + deploy-конфіги + `git init` — **deploy-ready**; live-деплой — окремий крок за узгодженням (рев'ю P0-deploy).
6. `docs/progress/phase-5.md`; відхилення — в `deviations.md`.

---

## Рішення по відкритих питаннях (обрано на глибину навчання)

1. CSV → **register-once копією** (окремі x/y-буфери, без detach, ре-реєстрація після рестарту).
2. Світла тема — **повна**, усі компоненти (семантичні токени).
3. Порівняння — **повне редагування гіперпараметрів на слот**.
4. Деплой — повна готовність (GH Pages основний + Vercel + Netlify); push — за користувачем.
5. Історія — **авто-запис осілих distinct-ранів** (дебаунс 1.5с + dedup + caps).
6. CSV-парсер — **власний повний RFC-4180**; кодування ознак — **one-hot/ordinal** (НЕ LabelEncoder для X).

---

## Відхилення/доповнення для `deviations.md` (Ф5) — попередньо

- ➕ `ExperimentSpec.dataset.kind += 'csv'` (token); нові стори `compareStore`/`historyStore`(persist v1)/`csvStore`; `CsvRuntimeDataset`, `HistoryEntry`, `METRIC_META`.
- 🔧 `REGISTER_CSV`(окремі x/y, копія)/`CSV_REGISTERED`/`UNREGISTER_CSV` + ре-реєстрація після рестарту; `runner.build_dataset` гілка `kind:'csv'`.
- 🔧 Порівняння — послідовно з `runId`-guard, dirty/stale-слоти, повне редагування; таблиця — union успішних + `METRIC_META`.
- 🔧 Історія — дебаунс-запис + dedup `algo|kind|fp|qs` + caps 250/50/200 + persist-міграція; restore повертає URL; CSV-restore за fingerprint.
- 🔧 CSV — повний RFC-4180 (BOM/лапки/переноси в полях); one-hot/ordinal для ознак, LabelEncode лише для цілі; пропущені → error/`__missing__`; строгий numeric.
- 🔧 Світла тема — повна (space-RGB токени, no-flash-скрипт, grep-аудит); мобільний — усі роути+майстер; `React.lazy` роути.
- 🔧 Деплой — `base` через env, нормалізований `basename`, postbuild `404.html`, `vercel.json`+`_redirects`, `git init`+README.
- ⚠ CSV не підтримує `;`/TSV/десяткову кому/не-UTF-8/коментарі (Ф5). IndexedDB-персист CSV — відкладено (restore за fingerprint). Live-push — дія користувача.

---

## Як опрацьовано рев'ю

**P0 (усі прийнято):**
- **Deploy acceptance** → розведено на «implementation-closed» (deploy-ready, моя частина) і «live-deployed» (push користувача); критерій роадмепу про живий лінк явно позначено як залежний від дії користувача.
- **CSV protocol без y** → окремі `xBuffer`/`yBuffer`/`yDtype`/`task`/`featureNames`/`targetClasses` + інваріанти довжин.
- **Transferable detach** → **не transfer-имо**; шлемо structured-clone копію, клієнт тримає неушкоджену канонічну (ще чистіше за «свіжа копія + канонічна»).
- **CSV history restore** → runtime-CSV не персиститься; запис несе `csvFingerprint`; restore відновлює за match, інакше банер «завантаж файл повторно» (IndexedDB — відкладено).

**Track A (усе прийнято):** `runSlot`/`markDirty`/`runAllDirty` + `slot.id`; статуси `dirty`/`cancelled` + `currentSpecHash`/`lastRunSpecHash`;
явний cancelled-branch + `runId`-guard; union успішних ключів; `METRIC_META` (direction+format); політика зміни task (скид слотів).

**Track B (усе прийнято):** `metrics` повні; dedup `algo|kind|fp|qs`; дебаунс-запис 1.5с; caps 250/50/200; `buildRestoreUrl` (навігує компонент); persist `version`+`migrate`+hydrate-валідація.

**Track C (усе прийнято):** «повний RFC-4180» + чесний список не-підтримки; header обов'язковий/тумблер; пропущені-значення політика; **one-hot/ordinal замість LabelEncoder для X** (LabelEncode лише ціль); строгий `Number(trim)`-детект; валідація цілі (класи 2..min(50,n), warn>20); token-lifecycle (uuid, регенерація, `UNREGISTER_CSV`); 2D-межа лише за 2 тренувальних ознак.

**Track D (усе прийнято):** формат токенів space-RGB; grep-аудит стрей-кольорів (+hover/focus/ring/…); WCAG AA/axe/скриншоти замість «оком»; no-flash pre-hydration скрипт; мобільні специфікації для `/compare`/`/history`/майстра/`/about`.

**Track E (усе прийнято):** postbuild-копія **зібраного** `index.html`→`404.html`; `base` через env + документація; нормалізація `basename`; окремий static-сервер (не `serve -s`) + Playwright для реальної перевірки GH Pages fallback.

**Тести (§7) і контракти (§8):** усі перелічені кейси додано до тест-списку; контракти CSV/compare/history/metric-meta/deploy вписано в розділ «Контракти».

**Свідомі уточнення (не пушбеки — вибір строгішої з опцій рев'ю):**
- Transfer → повністю прибрано (копія), а не «свіжа копія + канонічна» — усуває клас detach-багів (рев'ю сам пропонував clone для малих даних).
- 2D-межа CSV → «лише 2 тренувальні ознаки» (консистентно з наявною поведінкою builtin), а не «фіксувати решту на медіані» (менше прихованої магії, чесніше для навчання).
- CSV-restore → Variant A + fingerprint-рехідрація (без IndexedDB) — як рекомендував рев'ю (A мінімум, B опційно).
