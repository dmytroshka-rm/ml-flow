# Фаза 2 — Прогрес

**Статус: ЗАКРИТА ✅** (усі критерії приймання виконані, чекліст пройдено вручну й headless).

## Чекліст критеріїв приймання (10-roadmap Ф2)

- [x] 16+ алгоритмів end-to-end — реалізовано **21** (8 з Ф0–1 + 13 нових обов'язкових); чекліст на кожен пройдено.
- [x] Поліноміальна регресія: sine-wave + degree 1/3/15 наочно показує under/over-fitting (візитівка; e2e-перевірено).
- [x] Дерево рішень: структура рендериться (TreeViewSvg), глибина >8 обрізається з бейджем «✂ обрізано».
- [x] MLP: loss-крива малюється; авто-ретрен для slow вимкнено (лише ручний «Тренувати»).

## Що зроблено (кроки плану `docs/phase-2-plan.md`)

- **1 (типи):** `extras.{regressionCurve, featureImportance, coefficients(aggregation), treeStructure, lossCurve}`,
  `treeClassNames`; `TreeNodeJson` (tagged union); `DatasetSpec.{featureNamesUk, classNamesUk, targetNameUk}`,
  `dataset.featureNamesBase`; `IntParamSpec.default: number|null` (noneable None).
- **2 (runner v2):** гілка `regression` (метрики r2/mse/rmse/mae, scene-семантика J2, `regressionCurve` за сирим входом),
  capability-extras через `hasattr` (coef ndim-безпечно, importance з guard, `export_tree` з обрізкою глибини, lossCurve),
  власний генератор `__sine_wave__`, guard `make_regression`.
- **3 (worker):** читає `regCurveX/Y` (typed-array) + JSON-extras за наявністю поля.
- **4 (buildSpec/normalize):** MLP-tuple (числ. сорт), `'none'`→null, `featureNamesBase`; normalize task-aware
  (регресія useAllFeatures при nF>1; `make_regression` n_informative≤n_features; builtin nFeatures).
- **5 (класифікатори A4–A8):** decision-tree, random-forest, gradient-boosting (HistGB), naive-bayes, mlp.
- **6 (регресори B1–B3, B5–B9):** linear, ridge, lasso, knn-reg, decision-tree-reg, random-forest-reg, gradient-boosting-reg, svr.
- **7 (датасети):** regression-1d, sine-wave, regression-nd + builtin iris/wine/breast-cancer/diabetes (локалізація).
- **8 (контент):** 13 статей (6 секцій, KaTeX), 44 тултіпи параметрів, 4 метрики регресії; 48 пресетів (по 3 на алгоритм).
- **9 (viz):** `RegressionPlot` (крива/залишки/pred-vs-true), `FeatureImportancePlot`, `CoefficientsView`,
  `TreeViewSvg` (SVG, class/reg-семантика, обрізка), `LossCurvePlot`; `MetricsPanel` task-aware (R² gap).
- **10 (VizTabs):** task-aware набір + runtime-clamp; `DatasetPanel` один селектор для регресії.
- **11 (Home):** секції «Класифікація» (8) і «Регресія» (8) реальні; пошук.
- **12 (тести):** +buildSpec Ф2 (MLP/none/RF-reg), +normalize Ф2, +vizTabs helper, розширено строгий контент на всі 16 алго.

## Автоматична наскрізна перевірка (headless Chrome, Playwright, прод-білд)

Реальний Pyodide sklearn 1.6.1 — метрики збіглися з локальним Python **точно**:

| Кейс (seed 42) | UI (Pyodide 1.6.1) | Локальний Python (1.8.0) |
|---|---|---|
| Decision Tree · moons (depth 5) | Точність 0.920 | 0.920 |
| Random Forest Regressor · sine-wave | R² 0.906 / RMSE 0.206 | 0.906 / 0.206 |
| Linear Regression · sine-wave poly 3 | R² −0.141 (недонавчання) | −0.141 |

Вкладки за задачею з'являються коректно (Дерево, Важливість ознак, Графік моделі, Коефіцієнти, Крива втрат).
**0 console.errors, 0 pageerrors.** SPA fallback deep-route — 200.

## Тести

**618 vitest-тестів зелені** (registry 548 — строгий контент 16 алго + 48 пресетів; buildSpec 16; normalize 17; urlState 9;
engine 10; validate 13; vizTabs 6). Runner-smoke (headless/локально) — 20+ кейсів по сімʼях, усі `ok`, extras коректні,
poly-крива не лінійна для degree 3/15, `featureImportance ∉ extras` для HistGB, `coef.names.length===values.length`.

## Bundle

- main `index.js` ≈ 863 КБ (gzip 272 КБ) — **без Plotly** (bundle-grep PASS). Зростання проти Ф1 — нові viz + контент.
- `LazyPlot` ≈ 4.68 МБ у lazy-чанку. TreeViewSvg — власний SVG, без Plotly.

## Відкладено (у наступні фази)

- Опційні A9 (adaboost), B4 (elastic-net), B10 (mlp-regressor).
- Кластеризація (C1–C5), зниження розмірності (D1–D4) — Ф3.
- Інструменти аналізу (validation/learning curve, CV) — Ф4. pandas/CSV — Ф5.
- Train-залишки в RegressionPlot (зараз test-only).

## Відомі баги

_(нема)_

## Відхилення від плану

Див. `deviations.md` (Фаза 2: пункти 14–25).
