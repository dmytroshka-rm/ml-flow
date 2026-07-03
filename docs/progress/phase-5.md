# Фаза 5 — Прогрес

**Статус: implementation-closed ✅** (усі 3 кодові критерії виконані; deploy-ready). Останній критерій роадмепу
(«лінк працює з чистого браузера») — режим **live-deployed**, потребує push користувача (див. нижче).

## Чекліст критеріїв приймання (10-roadmap Ф5)

- [x] Порівняння SVM vs RF vs KNN на moons: 3 межі + зведена таблиця, кращий у рядку підсвічено (e2e: 4 колонки, 5 підсвічених клітин).
- [x] Свій CSV вантажиться, тренується, показує метрики (e2e: датасет «demo» обрано, точність присутня, 0 помилок; runner-smoke: clf 1.0, reg R² 0.9998).
- [x] Повний user journey без багів (e2e headless: compare/csv/history/тема — 0 console/page errors).
- [~] Продукт задеплоєний, лінк працює: **deploy-ready** (base/basename, 404.html, vercel.json, _redirects, README, git init). Live push — за користувачем.

## Що зроблено (треки `docs/phase-5-plan.md`)

- **A (compare):** `compareStore` — до 4 слотів, `dirty`/`cancelled`-статуси, `currentSpecHash`/`lastRunSpecHash`,
  **послідовне** тренування з `runId`-guard (stale не пишеться), `runSlot`/`runAllDirty`, `markAllDirty` на спільну зміну,
  зміна task → скид слотів. Переюз `buildSpec` через синтетичний core. UI: `CompareTopBar` (спільні датасет/scaler/ген-параметри),
  `CompareColumn` (повна панель параметрів на слот + міні-графік + «застаріло»), `CompareTable` (**union успішних** ключів +
  `METRIC_META` напрямок підсвітки). «+ Порівняти» у `LeftPanel` активна.
- **B (history):** `historyStore` (persist v1 + `migrate`/hydrate-валідація + куленепробивне `safeStorage`); повні `metrics`;
  dedup `algo|kind|(fp|dataset)|qs`; caps 250/50/200 (pinned не витісняється); `buildRestoreUrl` (навігує компонент);
  авто-запис у `usePlayground` на кожен успішний ран. Сторінка `/history` (таблиця, фільтр, ★-pin, відновити, видалити).
- **C (CSV):** `lib/csv.ts` — **повний RFC-4180** парсер (лапки/екрановані/коми й переноси в полях/CRLF/BOM), строгий
  `Number()`-детект, аналіз колонок, `buildCsvDataset` (**one-hot/ordinal для ознак, LabelEncode лише для цілі**, політика
  пропущених). `csvStore` + рантайм-`DatasetSpec` (реєстр `registerRuntimeDataset`, поза статичним `DATASETS`).
  Двигун: `REGISTER_CSV`(окремі x/y, **копією без detach**)/`CSV_REGISTERED`/`UNREGISTER_CSV`; клієнт тримає канонічні
  payload-и, **ре-реєстрація після рестарту** + lazy перед train. `runner.build_dataset` гілка `kind:'csv'` (генерична).
  `CsvWizard` (Radix Dialog: файл → аналіз → ціль/задача/кодування). `decodeState` визнає рантайм-CSV (та ж сесія).
- **D (поліровка):** світла тема **без правки компонентів** — сіра палітра Tailwind перевизначена на CSS-змінні, що
  **дзеркаляться** за темою (`index.css` + `tailwind.config`); no-flash pre-hydration скрипт; favicon (inline SVG) + мета/OG;
  `/about` (реальний контент); мобільний стек плейграунда; `React.lazy` роут-компоненти.
- **E (деплой-готовність):** `vite base` через `BASE_PATH`; `basename` нормалізований; postbuild `dist/index.html`→`dist/404.html`;
  `vercel.json` + `public/_redirects`; `npm run deploy` (gh-pages); README з покроковими інструкціями; `.gitignore` наявний.

## Наскрізна перевірка

**Vitest — 880 тестів зелені** (+31 проти Ф4): +compareStore (7), +historyStore (4), +csv (18), +engine CSV (2).
Реєстр 732; buildAnalysis 13; urlState 13; buildSpec 21; тощо.

**Runner-smoke (локально sklearn, `scratchpad/rsmoke5.py`) — усі PASS:** CSV-клас `accuracy 1.0` + decision-boundary;
невідомий токен → validation-error (не крах); CSV-регресія `R² 0.9998` (useAllFeatures).

**Headless Chrome (Playwright, прод-білд, реальний Pyodide 1.6.1) — `scratchpad/pw/verify-phase5.mjs`:**

| Кейс | Результат |
|---|---|
| Порівняння SVM/RF/KNN на moons | таблиця: 4 колонки, **5 підсвічених** кращих клітин |
| CSV upload на logistic-regression | датасет «demo» обрано, **точність присутня** |
| Історія | **3 записи** після тренувань (дедуп працює) |
| Світла тема | перемикається, `html` без `.dark` |

**0 console.errors, 0 pageerrors.** Deploy-ready: `BASE_PATH=/ml-flow/ npm run build` → `dist/404.html` з `/ml-flow/assets/`.

## Bundle / перф

`React.lazy` роутів дав головний чанк **220 КБ** (gzip 71 КБ) — було 943 КБ. Роути (Playground/Compare/History/Learn/
MarkdownView) — окремі lazy-чанки; Plotly у `LazyPlot` (4.68 МБ) лише за потребою.

## Live-деплой (дія користувача)

Готово до одного кроку. Для GitHub Pages: `BASE_PATH=/<repo>/ npm run build && npx gh-pages -d dist` (README). Для
Vercel/Netlify: `npm run build` + наявні `vercel.json`/`_redirects`. Потрібні лише remote + хостинг-акаунт користувача.

## Відомі баги / обмеження

- CSV не персиститься між сесіями (IndexedDB відкладено): історія CSV-рану після reload позначає «потрібне повторне
  завантаження» (fingerprint-рехідрація в тій самій сесії працює).
- CSV-парсер: лише UTF-8, кома-роздільник (без `;`/TSV/десяткової коми/коментарів — задокументовано).

## Відхилення від плану

Див. `deviations.md` (Фаза 5: пункти 44–52).
