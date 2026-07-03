# Фаза 1 — Прогрес

**Статус: ЗАКРИТА ✅** (усі критерії приймання виконані, чекліст пройдено вручну й headless).

## Чекліст критеріїв приймання (10-roadmap Ф1)

- [x] Кожен параметр 3 алгоритмів крутиться і видимо змінює результат; приховані visibleWhen не течуть у sklearn
      (buildSpec-фільтр + тести).
- [x] URL з параметрами відкривається в іншій вкладці в ідентичний стан (namespaced encode/decode, round-trip-тест, 3 сіди).
- [x] Датасет 20 ознак: межа рішень чесна (2 обрані) або відсутня (всі) за перемикачем (runner draw_boundary + DatasetPanel).
- [x] Некоректний стан неможливий: gamma зникає при kernel=linear; крос-обмеження в normalize (єдиний гейт).
- [x] Тест реєстру: контент + валідність пресетів — зелений (188 тестів).

## Що зроблено (кроки плану `docs/phase-1-plan.md`)

- **1 (типи):** `extras.{confusionMatrix,rocCurve,prCurve}`, `ProbaSurface.mode`, `RunResult.{metricsTrain,runSeq}`,
  `RunError.code`, `DatasetSpec.generator.fixedParams`, `PresetSpec.state` (стор-шейп), `PreprocessingState`/`SplitState`.
- **2 (реєстр):** +`knn-classifier`, +`svm-classifier`; +`circles`/`blobs`/`classification-nd`; `moons.fixedParams`;
  `registry/validate.ts` (validateParamValue/coerceParamValue); 9 пресетів; `content.ts` (glob params/**+metrics/*);
  повний контент (3 статті, 10 тултіпів параметрів, 5 метрик).
- **3 (тести реєстру):** строгий контент Ф1-алгоритмів; валідність пресетів; `generator.fixedParams∩params=∅`; `validate.test.ts`.
- **4 (runner v2):** генеричний; guard-и генератора; вибір ознак/useAllFeatures; препроцесор poly→scaler + guard;
  KNN clamp; proba train/test; метрики train+test; confusion/roc/pr; контрольовані ValueError (validation-error).
- **5 (worker):** читає розширений набір масивів; збирає всі extras умовно; RUN_ERROR з code.
- **6 (движок):** timeout 60с, `cancel(reason)` з code, hard-restart без double-reject, `runSeq`.
- **7 (стор/тема/URL/normalize):** повний `playgroundStore` (+`buildCoreState` — єдиний білдер, `applyState`-гейт);
  `lib/theme.ts` (dark/light, persist); `lib/urlState.ts` (namespaced, total decode, useUrlSync); `lib/normalize.ts` (I3).
- **8 (buildSpec v2):** featureX/Y/useAllFeatures, `datasetRandomState`, `genParams=fixed+user`, `extras=algo.extras`.
- **9 (UI):** `ParamControl` noneable + degree.max override + «?»-doc; три `Collapsible` панелі
  (`DatasetPanel`/`PreprocessingPanel`/`ParamPanel`); `FeaturePairSelector`.
- **10 (viz):** `viz/theme.ts` (палітра Safe); `DecisionBoundaryPlot` (proba-toggle, mode-підпис, datarevision, no-boundary);
  `ConfusionMatrixPlot`; `RocPrPlot` (ROC/PR, гейт за результатом); `MetricsPanel` (train/test, overfit-хінт train−test);
  `VizTabs`.
- **11 (контент):** `MarkdownView` + katex.min.css у main.tsx; `TheoryPanel` (колапс, стаття, «?»→param/metric md).
- **12 (пресети):** `PresetBar` + `applyPreset` (reset+merge+normalize; навігація для іншого алго через URL); toast.
- **13 (роути):** `/playground/:algoId` + redirect; `/learn/:algoId`; `Home`-каталог з пошуком; тема в Header.
- **14 (сторінка):** `PlaygroundPage` three-panel (`LeftPanel`/`CenterPanel`/`TheoryPanel`); error-card за code; Cancel.
- **15 (тести):** buildSpec(10), normalize(13), urlState(9), engine(10), validate(13), registry(133) — **188 зелених**.

## Автоматична наскрізна перевірка (headless Chrome, Playwright, прод-білд)

3 алгоритми × реальний Pyodide sklearn 1.6.1 → метрики збіглися з локальним Python **точно**:

| Кейс (seed 42, scaler=standard) | UI (Pyodide 1.6.1) | Локальний Python (1.8.0) |
|---|---|---|
| LogReg · moons (n=300, noise=0.2) | acc 0.853 / f1 0.852 | 0.853 / 0.852 |
| KNN k=5 · moons | acc 0.973 / f1 0.973 | 0.973 / 0.973 |
| SVM rbf · circles (noise=0.1) | acc 1.000 / f1 1.000 | 1.000 / 1.000 |

**0 console.errors, 0 pageerrors.** SPA fallback для `/playground/svm-classifier` (прямий refresh) — 200.

## Bundle

- main `index.js` ≈ 786 КБ (gzip 249 КБ) — **без Plotly** (bundle-grep PASS). Зросло проти Ф0 через react-markdown+KaTeX.
- `LazyPlot` ≈ 4.68 МБ у окремому lazy-чанку (Plotly) — не тягнеться на головну.
- KaTeX-шрифти — окремі asset-и, вантажаться лише при рендері формул.

## Відкладено (у наступні фази)

- coefficients-viz, регресія/кластеризація/зниження розмірності (Ф2+).
- `gamma=scale/auto`-перемикач, `+Порівняти` (Ф3), концепт-статті й глосарій (Ф4).
- pandas/CSV-датасети (Ф2).

## Відомі баги

_(нема)_

## Відхилення від плану

Див. `deviations.md` (Фаза 1: пункти 6–13).
