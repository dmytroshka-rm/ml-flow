# Фаза 0 — Прогрес

**Статус: ЗАКРИТА ✅** (усі критерії приймання виконані, чекліст пройдено).

## Чекліст критеріїв приймання

- [x] npm run dev → заглушка відкривається, двигун вантажиться з видимим прогресом
- [x] Слайдер C → метрики і межа рішень оновлюються, UI не фрізиться
- [x] Швидке смикання слайдера → виконується лише останній запит
- [x] Метрики збігаються зі sklearn (ручна перевірка з фіксованим сідом)
- [x] Vitest: тести двигуна і реєстру зелені
- [x] npm run build → без помилок, працює через npx serve -s dist

## Що зроблено

- **КРОК 1–1.5:** скафолд (Vite 5 + React 18 + TS strict + Tailwind 3 + ESLint/Prettier +
  Vitest 2), роутер із заглушками (Home/Playground/Learn/Compare/About), хедер з
  індикатором движка. Progress-файли створено на старті.
- **КРОК 2–5:** реєстр — `types.ts` (канон 03 + уточнення), `logistic-regression`,
  `moons`, `index.ts`, stub-контент, `registry.test.ts` (18 тестів).
- **КРОК 6–9:** движок — `protocol.ts`, генеричний `runner.py`, `pyodide.worker.ts`
  (transferables, PyProxy destroy у finally), `EngineClient` з latest-wins і рестартом.
- **КРОК 10–13:** `engineStore`/`playgroundStore`, `buildSpec`, `debounce`/`logScale`/`format`,
  `ParamControl`/`ParamPanel`/`MetricBadge`/`Header`/`InfoTooltip`, `LazyPlot` (окремий чанк) +
  `DecisionBoundaryPlot`, `usePlayground` (debounce 400 + token guard), `PlaygroundPage`.
- **КРОК 14–15:** `engine.test.ts` (7), `buildSpec.test.ts` (7). Разом **32 тести зелені**.

## Автоматична наскрізна перевірка (headless Chrome, Playwright)

Прод-білд (`serve -s dist`) → `/playground`:
- Pyodide 0.27.5 завантажився з jsdelivr, движок → READY.
- Авто-тренування відпрацювало, межа рішень і метрики відрендерились.
- **0 console.errors, 0 pageerrors.**

### Референс метрик (seed 42, make_moons n=300 noise=0.2, LogReg C=1 penalty=l2 solver=saga)

| Метрика | UI (Pyodide sklearn 1.6.1) | Локальний Python (sklearn 1.8.0) |
|---|---|---|
| accuracy | 0.827 | 0.827 |
| f1_macro | 0.826 | 0.826 |
| precision_macro | 0.832 | 0.832 |
| recall_macro | 0.828 | 0.828 |

Збіг точний → метрики рахує sklearn, JS лише форматує (інваріант 5).

## Bundle

- main `index.js` ≈ 292 КБ (gzip 97 КБ) — **без Plotly**.
- `LazyPlot` ≈ 4.68 МБ у окремому чанку (lazy) — не тягнеться на головну (інваріант 6).
- `pyodide.worker.js` — окремий чанк.

## Відкладено (перенесено у Фазу 1)

- Preprocessing-панель (scaler, polynomialDegree) — runner кидає ValueError, якщо не none/1.
- Пресети, повний контент статей і тултіпів (зараз stub + `short`-фолбек).
- proba-surface, coefficients, друга/третя візуалізації.

## Відомі баги

_(нема)_

## Відхилення від плану

Див. `deviations.md` (5 записів: rename decisionBoundary, pythonTraceback, pandas,
vitest ^2, radix-collapsible).
