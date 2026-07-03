# Фаза 0 — Детальний план реалізації «Сталева нитка»

Мета: **наскрізний ланцюжок** — один алгоритм (Логістична регресія) + один датасет (moons) + один графік (межа рішень), що доводить архітектуру цілком.

Фаза закрита ⇔ всі критерії приймання з `docs/10-roadmap.md` виконані і чекліст пройдено вручну.

---

## Порядок і залежності кроків

```
1 (scaffold) → 1.5 (progress file) → 2 (types) → 3 (registry specs) → 4 (stub content) → 5 (registry test)
                                          ↓
                         6 (engine protocol) → 7 (runner.py) → 8 (worker) → 9 (client)
                                                                                   ↓
                                       10 (stores + buildSpec) → 11 (UI components) → 12 (Plotly) → 13 (playground)
                                                                                   ↓
                                                              14 (engine + buildSpec tests)
                                                                                   ↓
                                                              15 (закрити progress file)
```

Кроки 5 і 6–9 **незалежні після кроку 2** — реєстр і двигун можна робити паралельно. На практиці: 1→1.5→2→3→4→5 (реєстр валідний), потім 6→7→8→9 (двигун), потім 10→11→12→13 (UI), потім 14 (тести).

---

## КРОК 1 — Скафолд проєкту

**Ініціалізуємо Vite-проєкт і налаштовуємо весь тулчейн.**

### Файли і їх зміст

```
ml-flow/
├── package.json          # всі залежності зі стеку (02-tech-stack.md)
├── vite.config.ts        # plugin-react + alias @/ → src/
├── tsconfig.json         # strict:true, paths для @/, noUncheckedIndexedAccess
├── tailwind.config.js    # darkMode: 'class', content: ['./index.html', './src/**/*.{ts,tsx}']
├── postcss.config.js     # autoprefixer
├── .eslintrc.cjs         # eslint + @typescript-eslint + react-hooks
├── .prettierrc           # singleQuote: true, semi: false
├── vitest.config.ts      # environment: jsdom, globals: true
├── index.html            # <title>ML Flow</title>, #root
└── src/
    ├── vite-env.d.ts      # /// <reference types="vite/client" />
    ├── main.tsx           # ReactDOM.createRoot + BrowserRouter
    ├── App.tsx            # роутер з заглушками + запуск engine.warmup()
    └── routes/
        ├── Home.tsx       # заглушка
        ├── Playground.tsx # заглушка
        ├── Learn.tsx      # заглушка
        ├── Compare.tsx    # заглушка
        └── About.tsx      # заглушка
```

### Нюанси конфігурації

**`tailwind.config.js`:** `content: ['./index.html', './src/**/*.{ts,tsx}']` — включаємо `.ts` щоб не пропустити класи в non-component файлах і `index.html`.

**`noUncheckedIndexedAccess`:** робить індексний доступ до TypedArray (`labelsTest[i]`) типом `number | undefined`. Здебільшого це порівняння (ок), а `featureNames` — кортеж `[string, string]`, тож індексація `[0]`/`[1]` безпечна. Але подекуди в Plot/воркері знадобиться guard або `!`, щоб `tsc --noEmit` (DoD) не впав — це очікувано, не сюрприз.

**`src/vite-env.d.ts`:** Обов'язковий файл:
```ts
/// <reference types="vite/client" />
```
Без нього TypeScript не знає типи `import.meta.glob`, `?raw`-імпортів і `?worker`-імпортів.

**Vite worker:** Воркер створюється через:
```ts
new Worker(new URL('./pyodide.worker.ts', import.meta.url), { type: 'module' })
```
Важливо: `new URL(...)` має стояти **прямо всередині** `new Worker(...)`, а `{ type: 'module' }` — статичний object literal (не змінна). Лише тоді Vite розпізнає воркер при збірці. `worker: { format: 'es' }` у `vite.config.ts` — опційне налаштування production-збірки, але не причина, чому dev може не працювати. Це підтверджено офіційною документацією Vite і Pyodide (classic workers з `importScripts()` не підтримуються Pyodide 0.27+).

### Перевірка кроку

`npm run dev` відкриває порожній шелл без помилок у консолі; `npm run build` — зелений.

---

## КРОК 1.5 — Створити progress файл (на початку, не в кінці)

Створити `docs/progress/phase-0.md` (нижче) і порожній `docs/progress/deviations.md` зараз, щоб заповнювати по ходу. У Фазі 0 вже назбиралось щонайменше три записи для `deviations.md`: перейменування полів `decisionBoundary` (КРОК 2), стандартизація `pythonTraceback` замість `traceback` (КРОК 2), відкладення `pandas` до Фази 2 (КРОК 8).

```markdown
# Фаза 0 — Прогрес

## Чекліст критеріїв приймання

- [ ] npm run dev → заглушка відкривається, двигун вантажиться з видимим прогресом
- [ ] Слайдер C → метрики і межа рішень оновлюються, UI не фрізиться
- [ ] Швидке смикання слайдера → виконується лише останній запит
- [ ] Метрики збігаються зі sklearn (ручна перевірка з фіксованим сідом)
- [ ] Vitest: тести двигуна і реєстру зелені
- [ ] npm run build → без помилок, працює через npx serve -s dist

## Що зроблено

## Відкладено (перенесено у Фазу 1)

## Відомі баги

## Відхилення від плану (→ docs/progress/deviations.md)
```

---

## КРОК 2 — Типи реєстру

**`src/registry/types.ts` — усі TypeScript-типи. Це фундамент, від якого залежить весь інший код.**

### Зміни відносно `docs/03-registry-and-types.md`

Файл здебільшого збігається з канонічним. Частина пунктів нижче — **уточнення** (поля в оригіналі описані неповно), а частина — **свідомі відхилення** (перейменування / зміна типу). Кожне відхилення позначено 🔻 і **обов'язково фіксується в `docs/progress/deviations.md`** (інваріант 7: канонічні поля не перейменовуються без запису; доки 00–10 заморожені).

**`RunResult.warnings`** — додати:
```ts
export interface RunResult {
  ok: true
  timingMs: number
  metrics: Record<string, number>
  warnings?: string[]           // ← python warnings.catch_warnings
  scene: { ... }
  extras: { ... }
}
```

🔻 **`RunError.pythonTraceback` vs `traceback`** — канон суперечить сам собі: `03-registry-and-types.md:228` має `RunError.pythonTraceback`, а `05-compute-engine.md:36` у протоколі — `traceback`. Стандартизуємо на **`pythonTraceback`** скрізь (протокол, воркер, клієнт). Записати в `deviations.md` як узгодження розсинхрону канону.

**`decisionBoundary` і `probaSurface`** — уточнити типи:
```ts
extras: {
  decisionBoundary?: {
    xAxis: Float64Array  // ← вісь X: nx унікальних значень
    yAxis: Float64Array  // ← вісь Y: ny унікальних значень
    z: Int32Array        // ← класи, плоский ny*nx, row-major
    nx: number
    ny: number
  }
  probaSurface?: {
    xAxis: Float64Array
    yAxis: Float64Array
    z: Float64Array      // ← ймовірності: float
    nx: number
    ny: number
  }
}
```

🔻 Це відхилення від канону `03:208` (`decisionBoundary: { x, y, z: Float64Array, nx, ny }`): поля `x`/`y` перейменовано на `xAxis`/`yAxis` (це унікальні осі сітки, а не плоский mesh — назва прибирає двозначність), а `z` для `decisionBoundary` звужено до `Int32Array` (класи — цілі; `probaSurface.z` лишається `Float64Array`). Записати в `deviations.md`. Використовувати `xAxis`/`yAxis` **послідовно** в типах, воркері (КРОК 8) і Plot (КРОК 12) — бо `08-visualizations.md:10` посилається на `extras.decisionBoundary` узагальнено, отже єдине джерело назв підполів — цей план.

**`ExperimentSpec.dataset`** — розширити, щоб runner.py міг будувати датасет без if-ів на id:
```ts
export interface ExperimentSpec {
  task: TaskType
  dataset: {
    id: string
    kind: 'generator' | 'builtin'  // ← 'csv' виключено: не реалізовано у Phase 0
    fn?: string          // ← для generator: 'make_moons', 'make_blobs'…
    loader?: string      // ← для builtin: 'load_iris'…
    genParams?: Record<string, number | string | boolean>
    featureX?: number
    featureY?: number
    useAllFeatures: boolean
    randomState: number
  }
  preprocessing: {
    scaler: 'none' | 'standard' | 'minmax' | 'robust'
    polynomialDegree: number
  }
  split: {
    testSize: number
    randomState: number
    stratify: boolean
  }
  algorithm: {
    id: string
    sklearnClass: string
    params: Record<string, unknown>
  }
  extras: ExtraKind[]
  sweep?: { param: string; values: (number | string)[] }
  cv?: { folds: number }
}
```

> Примітка: `'csv'` у `dataset.kind` з'явиться у Фазі 5 разом з UI для завантаження файлів. До тих пір передавати `'csv'` у runner.py — помилка часу виконання (runner кине `ValueError`).

### Перевірка

`tsc --noEmit` — без помилок.

---

## КРОК 3 — Специфікації в реєстрі

**Два файли специфікацій + збірка реєстру.**

### 3.1 `src/registry/algorithms/logistic-regression.ts`

```ts
import type { AlgorithmSpec } from '../types'

export const logisticRegression: AlgorithmSpec = {
  id: 'logistic-regression',
  title: 'Логістична регресія',
  titleEn: 'Logistic Regression',
  tagline: 'Лінійний класифікатор, що оцінює ймовірність належності до класу',
  task: 'classification',
  category: 'linear',
  sklearnClass: 'sklearn.linear_model.LogisticRegression',
  params: [
    {
      name: 'C',
      label: 'Сила регуляризації (C)',
      short: 'C — обернена сила регуляризації. Менше C → простіша модель, більше C → сильніше підлаштування під дані.',
      kind: 'number',
      min: 0.001,
      max: 1000,
      step: 0.001,
      logScale: true,
      default: 1.0,
      tier: 'primary',
    },
    {
      name: 'penalty',
      label: 'Тип регуляризації',
      short: 'Визначає, як модель штрафує великі коефіцієнти. L2 — квадрат норми, L1 — абсолютна норма.',
      kind: 'select',
      options: [
        { value: 'l2', label: 'L2 (Ridge)' },
        { value: 'l1', label: 'L1 (Lasso)' },
        // 'none' виключено у Фазі 0.
        // Phase 0 pinned: Pyodide 0.27.5 → scikit-learn 1.6.1, де penalty='l1'/'l2' валідний.
        // Якщо оновлюємо до sklearn >= 1.8, треба мігрувати UI з penalty на l1_ratio/C
        // (penalty deprecated з 1.8).
      ],
      default: 'l2',
      tier: 'primary',
    },
    {
      name: 'max_iter',
      label: 'Максимум ітерацій',
      short: 'Скільки кроків оптимізації дозволено моделі. Якщо модель не сходиться — збільш це значення.',
      kind: 'int',
      min: 100,
      max: 5000,
      step: 100,
      default: 2000,   // 2000, не 1000: solver='saga' потребує більше ітерацій
      tier: 'advanced',
    },
  ],
  fixedParams: {
    solver: 'saga',      // підтримує L1 і L2; дефолтний lbfgs не підтримує L1
    random_state: 42,
  },
  // Phase 0: тільки decision-boundary.
  // proba-surface і coefficients будуть додані у Фазах 1/2
  // разом із реальним обчисленням у runner.py, типами transfer і UI-tabs.
  extras: ['decision-boundary'],
  cost: 'fast',
  presets: [],           // будуть додані у Фазі 1
}
```

### 3.2 `src/registry/datasets/moons.ts`

```ts
import type { DatasetSpec } from '../types'

export const moonsDataset: DatasetSpec = {
  id: 'moons',
  title: 'Два півмісяці',
  task: ['classification', 'clustering'],
  kind: 'generator',
  generator: {
    fn: 'make_moons',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок у датасеті.',
        kind: 'int',
        min: 50,
        max: 2000,
        step: 50,
        default: 300,
        tier: 'primary',
      },
      {
        name: 'noise',
        label: 'Рівень шуму',
        short: 'Стандартне відхилення гаусівського шуму. 0 — ідеальні дуги, 0.5 — хаос.',
        kind: 'number',
        min: 0,
        max: 0.5,
        step: 0.01,
        default: 0.2,
        tier: 'primary',
      },
    ],
  },
  description: 'Два перетинаючихся півмісяці — класичний нелінійний датасет для класифікації.',
  maxSamples: 2000,
}
```

### 3.3 Правило злиття `fixedParams`

**Правило:** `fixedParams` завжди перемагають user-params. runner.py отримує вже злиті параметри і нічого не знає про `fixedParams`. Єдине місце злиття — `buildSpec.ts`.

### 3.4–3.5 Реєстр

`src/registry/presets/index.ts` — порожній масив; `src/registry/index.ts` — агрегує `ALGORITHMS`, `DATASETS`, `PRESETS`, функції `getAlgorithm`, `getDataset`, `groupAlgorithmsByTask`, `contentMap` (Крок 5).

---

## КРОК 4 — Stub-контент

```
src/content/
├── algorithms/
│   └── logistic-regression.md   # stub: заголовок + порожні секції
└── params/
    └── logistic-regression/
        ├── C.md
        ├── penalty.md
        └── max_iter.md
```

Мінімальний вміст — 1–3 рядки на файл. Повний контент — Фаза 1. Достатньо щоб тест реєстру пройшов.

---

## КРОК 5 — Тест реєстру

**`src/registry/registry.test.ts`**

### `import.meta.glob` з правильним синтаксисом

```ts
const contentMap = import.meta.glob('../content/algorithms/*.md', {
  query: '?raw',
  import: 'default',   // ← без цього отримаємо module object, не string
  eager: true,
}) as Record<string, string>

export function hasAlgorithmContent(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    contentMap,
    `../content/algorithms/${id}.md`,
  )
}
```

### Що тест перевіряє

1. `id` унікальний і відповідає kebab-case
2. `algo.title`, `titleEn`, `tagline` — непорожні
3. `NumberParamSpec`/`IntParamSpec`: `default >= min && default <= max`
4. `SelectParamSpec`: `default` ∈ `options.map(o => o.value)`
5. Кожен `ParamSpec` — непорожні `name`, `label`, `short`
6. `visibleWhen.param` — такий параметр існує в `algo.params`
7. `hasAlgorithmContent(algo.id) === true`
8. `algo.sklearnClass.startsWith('sklearn.')`
9. `algo.presets.every(pid => PRESETS.some(p => p.id === pid))`

---

## КРОК 6 — Протокол движка

**`src/engine/protocol.ts`**

```ts
import type { ExperimentSpec, RunResult } from '../registry/types'

// main → worker
export type ToWorker =
  | { type: 'BOOT' }
  | { type: 'TRAIN'; requestId: number; spec: ExperimentSpec }
  | { type: 'PING'; id: number }

// worker → main
export type FromWorker =
  | { type: 'BOOT_PROGRESS'; stage: 'pyodide' | 'packages' | 'runner'; pct: number }
  | { type: 'READY'; versions: { pyodide: string; sklearn: string } }
  | { type: 'BOOT_ERROR'; message: string }
  | { type: 'RESULT'; requestId: number; result: RunResultTransfer }
  | { type: 'RUN_ERROR'; requestId: number; message: string; pythonTraceback?: string }
  | { type: 'PROGRESS'; requestId: number; pct: number; note?: string }
  | { type: 'PONG'; id: number }

export type EngineStatus = 'idle' | 'booting' | 'ready' | 'running' | 'restarting' | 'failed'

export interface EngineVersions { pyodide: string; sklearn: string }

// Використовується у progressListeners і в Header
export interface BootProgress {
  stage: 'pyodide' | 'packages' | 'runner'
  pct: number
}

// На Фазі 0 — alias. У Фазах 3+ може знадобитись окремий тип.
export type RunResultTransfer = RunResult
```

---

## КРОК 7 — Python runner

**`src/engine/python/runner.py`**

```python
import json, time, importlib, warnings as _warnings, inspect
import numpy as np
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn import metrics as M

ALLOWED_MODULES = ("sklearn.",)

# Великі масиви для передачі у воркер через pyodide.globals.
# Воркер читає: pyodide.globals.get('_result_arrays')
global _result_arrays
_result_arrays = {}

def py_float(x):
    """Конвертує numpy scalar у Python float для json.dumps."""
    return float(x) if x is not None else None

def resolve_class(path: str):
    if not any(path.startswith(m) for m in ALLOWED_MODULES):
        raise ValueError(f"Заборонений клас: {path}")
    module_path, class_name = path.rsplit(".", 1)
    return getattr(importlib.import_module(module_path), class_name)

def build_dataset(ds_spec: dict):
    """
    Генеричний: kind + fn/loader — жодних if-ів на id.
    Повертає (X: ndarray, y: ndarray | None, feature_names: list[str]).
    """
    kind = ds_spec["kind"]
    random_state = ds_spec.get("randomState", 42)

    if kind == "generator":
        fn_name = ds_spec["fn"]
        fn = getattr(importlib.import_module("sklearn.datasets"), fn_name)
        gen_params = dict(ds_spec.get("genParams", {}))
        if "random_state" in inspect.signature(fn).parameters:
            gen_params["random_state"] = random_state
        result = fn(**gen_params)
        X, y = result[0], result[1]
        feature_names = [f"x{i}" for i in range(X.shape[1])]

    elif kind == "builtin":
        loader_name = ds_spec["loader"]
        loader = getattr(importlib.import_module("sklearn.datasets"), loader_name)
        data = loader()
        X, y = data.data, data.target
        feature_names = list(data.feature_names) if hasattr(data, "feature_names") else \
                        [f"x{i}" for i in range(X.shape[1])]

    else:
        # 'csv' і будь-який інший kind — явна помилка
        raise ValueError(
            f"Dataset kind '{kind}' is not implemented in Phase 0. "
            "Supported: 'generator', 'builtin'."
        )

    return np.asarray(X, dtype=np.float64), y, feature_names

def build_preprocessor(preprocessing: dict) -> list:
    """
    Phase 0: завжди scaler='none' і polynomialDegree=1.
    Якщо передано інше — кидаємо помилку, щоб не давати мовчки неправильний результат.
    Phase 1+: StandardScaler / MinMaxScaler / RobustScaler / PolynomialFeatures.
    """
    scaler = preprocessing.get("scaler", "none")
    degree = preprocessing.get("polynomialDegree", 1)

    if scaler != "none" or degree != 1:
        raise ValueError(
            f"Preprocessing is not implemented in Phase 0: "
            f"scaler={scaler!r}, polynomialDegree={degree}. "
            "Expected scaler='none' and polynomialDegree=1."
        )

    return []

def compute_metrics_classification(y_true, y_pred) -> dict:
    """
    Phase 0: 4 основних метрики. Confusion matrix — Фаза 1.
    Всі numpy scalars кастуються через py_float (np.float64 ламає json.dumps).
    """
    return {
        "accuracy":        py_float(M.accuracy_score(y_true, y_pred)),
        "f1_macro":        py_float(M.f1_score(y_true, y_pred, average="macro", zero_division=0)),
        "precision_macro": py_float(M.precision_score(y_true, y_pred, average="macro", zero_division=0)),
        "recall_macro":    py_float(M.recall_score(y_true, y_pred, average="macro", zero_division=0)),
    }

def compute_decision_boundary(pipeline, X_2d: np.ndarray):
    """
    Сітка 100x100 з padding 10%.
    Повертає (x_axis[nx], y_axis[ny], z_flat[ny*nx]) — row-major.
    Plotly contour: x=x_axis, y=y_axis, z=reshape(ny, nx).
    """
    nx, ny = 100, 100
    pad = 0.1
    x_min, x_max = X_2d[:, 0].min(), X_2d[:, 0].max()
    y_min, y_max = X_2d[:, 1].min(), X_2d[:, 1].max()
    x_range = x_max - x_min; y_range = y_max - y_min
    x_axis = np.linspace(x_min - pad * x_range, x_max + pad * x_range, nx)
    y_axis = np.linspace(y_min - pad * y_range, y_max + pad * y_range, ny)
    xx, yy = np.meshgrid(x_axis, y_axis)
    grid = np.c_[xx.ravel(), yy.ravel()]
    z = pipeline.predict(grid).reshape(ny, nx)
    return (
        np.asarray(x_axis, dtype=np.float64),
        np.asarray(y_axis, dtype=np.float64),
        np.asarray(z.ravel(), dtype=np.int32),
    )

def run_experiment(spec_json: str) -> str:
    global _result_arrays
    spec = json.loads(spec_json)
    t0 = time.perf_counter()
    collected_warnings = []

    with _warnings.catch_warnings(record=True) as w:
        _warnings.simplefilter("always")

        X, y, feature_names_all = build_dataset(spec["dataset"])

        fx = spec["dataset"].get("featureX", 0)
        fy = spec["dataset"].get("featureY", 1)
        X_2d = X[:, [fx, fy]]
        feat_names = [feature_names_all[fx], feature_names_all[fy]]

        split = spec["split"]
        stratify_arg = y if split.get("stratify") and spec["task"] == "classification" else None
        X_tr, X_te, y_tr, y_te = train_test_split(
            X_2d, y,
            test_size=split["testSize"],
            random_state=split["randomState"],
            stratify=stratify_arg,
        )

        preprocessor_steps = build_preprocessor(spec["preprocessing"])
        Est = resolve_class(spec["algorithm"]["sklearnClass"])
        pipeline = Pipeline(preprocessor_steps + [("model", Est(**spec["algorithm"]["params"]))])

        pipeline.fit(X_tr, y_tr)
        y_pred = pipeline.predict(X_te)

        task = spec["task"]
        metrics = {}
        if task == "classification":
            metrics = compute_metrics_classification(y_te, y_pred)

        x_axis, y_axis, db_z = None, None, None
        if "decision-boundary" in spec.get("extras", []):
            x_axis, y_axis, db_z = compute_decision_boundary(pipeline, X_2d)

        for warning in w:
            collected_warnings.append(str(warning.message))

    _result_arrays = {
        "xTrain":      np.asarray(X_tr[:, 0], dtype=np.float64),
        "yTrainCoord": np.asarray(X_tr[:, 1], dtype=np.float64),
        "xTest":       np.asarray(X_te[:, 0], dtype=np.float64),
        "yTestCoord":  np.asarray(X_te[:, 1], dtype=np.float64),
        "labelsTrain": np.asarray(y_tr, dtype=np.int32),
        "labelsTest":  np.asarray(y_te, dtype=np.int32),
        "predTest":    np.asarray(y_pred, dtype=np.int32),
        "dbXAxis":     x_axis if x_axis is not None else np.array([], dtype=np.float64),
        "dbYAxis":     y_axis if y_axis is not None else np.array([], dtype=np.float64),
        "dbZ":         db_z   if db_z   is not None else np.array([], dtype=np.int32),
    }

    return json.dumps({
        "ok": True,
        "timingMs": py_float((time.perf_counter() - t0) * 1000),
        "metrics": metrics,
        "warnings": collected_warnings,
        "scene": { "featureNames": feat_names },
        "extrasShape": {
            "decisionBoundary": { "nx": 100, "ny": 100 }
        } if db_z is not None else {},
    })
```

---

## КРОК 8 — Web Worker

**`src/engine/pyodide.worker.ts`**

```ts
import RUNNER_SRC from './python/runner.py?raw'
import type { ToWorker, FromWorker, RunResultTransfer } from './protocol'
import type { RunResult } from '../registry/types'

// Phase 0 pinned: Pyodide 0.27.5 => scikit-learn 1.6.1.
// Не міняти без повторного ручного metrics check і оновлення penalty-коментаря.
const PYODIDE_VERSION  = 'v0.27.5'
const PYODIDE_BASE_URL = `https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full/`
const PYODIDE_MJS_URL  = `${PYODIDE_BASE_URL}pyodide.mjs`

let pyodide: any = null

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const msg = e.data
  switch (msg.type) {
    case 'BOOT':  await handleBoot(); break
    case 'TRAIN': await handleTrain(msg); break
    case 'PING':  post({ type: 'PONG', id: msg.id }); break
  }
}

async function handleBoot() {
  try {
    post({ type: 'BOOT_PROGRESS', stage: 'pyodide', pct: 10 })
    const { loadPyodide } = await import(/* @vite-ignore */ PYODIDE_MJS_URL)
    pyodide = await loadPyodide({ indexURL: PYODIDE_BASE_URL })

    post({ type: 'BOOT_PROGRESS', stage: 'packages', pct: 40 })
    // Phase 0: тільки numpy + scikit-learn.
    // 🔻 Відхилення від 05-compute-engine.md:15 (там boot вантажить і pandas):
    // pandas відкладено до Phase 2+ (CSV / builtin датасети з DataFrame) — швидший boot.
    // Зафіксувати в docs/progress/deviations.md.
    await pyodide.loadPackage(['numpy', 'scikit-learn'])

    post({ type: 'BOOT_PROGRESS', stage: 'runner', pct: 90 })
    await pyodide.runPythonAsync(RUNNER_SRC)

    const sklearnVer: string = pyodide.runPython(
      'import sklearn; sklearn.__version__'
    )
    post({ type: 'READY', versions: { pyodide: pyodide.version, sklearn: sklearnVer } })
  } catch (err: any) {
    post({ type: 'BOOT_ERROR', message: err.message ?? String(err) })
  }
}

async function handleTrain({ requestId, spec }: Extract<ToWorker, { type: 'TRAIN' }>) {
  try {
    const specJson  = JSON.stringify(spec)
    const resultJson: string = await pyodide.runPythonAsync(
      `run_experiment(${JSON.stringify(specJson)})`
    )
    const scalars = JSON.parse(resultJson)

    // Читаємо масиви з Python-глобала через pyodide.globals.
    // dict_converter: Object.fromEntries → plain object (НЕ Map!), тому доступ через [].
    // create_pyproxies: false → numpy arrays конвертуються прямо в TypedArray без проміжних PyProxy.
    const arrProxy = pyodide.globals.get('_result_arrays')
    let arrObj: Record<string, unknown>
    try {
      arrObj = arrProxy.toJs({
        dict_converter: Object.fromEntries,
        create_pyproxies: false,
      }) as Record<string, unknown>
    } finally {
      arrProxy.destroy()   // ← завжди, навіть при помилці toJs
    }

    const toF64 = (k: string): Float64Array => {
      const v = arrObj[k]
      if (v instanceof Float64Array) return v
      if (Array.isArray(v)) return new Float64Array(v)
      return new Float64Array(0)
    }
    const toI32 = (k: string): Int32Array => {
      const v = arrObj[k]
      if (v instanceof Int32Array) return v
      if (Array.isArray(v)) return new Int32Array(v)
      return new Int32Array(0)
    }

    const xTrain      = toF64('xTrain'),   yTrainCoord = toF64('yTrainCoord')
    const xTest       = toF64('xTest'),    yTestCoord  = toF64('yTestCoord')
    const labelsTrain = toI32('labelsTrain'), labelsTest = toI32('labelsTest')
    const predTest    = toI32('predTest')
    const dbXAxis     = toF64('dbXAxis'),  dbYAxis = toF64('dbYAxis')
    const dbZ         = toI32('dbZ')

    const result: RunResultTransfer = {
      ok: true,
      timingMs:  scalars.timingMs,
      metrics:   scalars.metrics,
      warnings:  scalars.warnings ?? [],
      scene: {
        xTrain, yTrainCoord, xTest, yTestCoord,
        labelsTrain, labelsTest, predTest,
        featureNames: scalars.scene.featureNames,
      },
      extras: dbZ.length > 0 ? {
        decisionBoundary: {
          xAxis: dbXAxis,
          yAxis: dbYAxis,
          z:     dbZ,
          ...scalars.extrasShape.decisionBoundary,
        },
      } : {},
    }

    const transferables = [
      xTrain, yTrainCoord, xTest, yTestCoord,
      labelsTrain, labelsTest, predTest,
      dbXAxis, dbYAxis, dbZ,
    ].map(a => a.buffer)

    self.postMessage({ type: 'RESULT', requestId, result } satisfies FromWorker, transferables)
  } catch (err: any) {
    post({
      type: 'RUN_ERROR',
      requestId,
      message: err.message ?? String(err),
      pythonTraceback: err.toString(),
    })
  }
}

function post(msg: FromWorker) { self.postMessage(msg) }
```

### CDN vs self-host

**Дефолт — CDN (jsdelivr module).** Fallback — self-hosted module (не classic, бо Pyodide 0.27+ вимагає ES modules):
```
// Self-hosted: скопіювати дистрибутив у public/pyodide/, змінити PYODIDE_BASE_URL = '/pyodide/'
```
Рішення фіксується коментарем після першого тестового запуску.

---

## КРОК 9 — EngineClient

**`src/engine/client.ts`**

### Інваріант latest-wins

`running` — PendingRun, що **зараз виконується у воркері**. `latestRequestId` — id **найновішого** виклику `run()`. Вони можуть відрізнятись, якщо під час виконання прийшов новіший запит.

Правило `completeRun`: коли воркер повертає RESULT з `requestId === running.requestId` — завжди звільняємо busy-slot і стартуємо queued. Але `settle(pending)` (resolve/reject фінального promise) викликаємо **тільки якщо** `requestId === latestRequestId`.

```ts
interface PendingRun {
  requestId: number
  spec: ExperimentSpec
  resolve: (r: RunResult) => void
  reject:  (e: RunError)  => void
}

export class EngineClient {
  private running: PendingRun | null = null   // те, що зараз у воркері
  private queued:  PendingRun | null = null   // наступний, чекає на running
  private latestRequestId = 0                 // id найновішого run()
  private isWorkerBusy    = false

  private requestCounter = 0
  private worker: Worker | null = null

  private warmupPromise:  Promise<void> | null = null
  private warmupResolve:  (() => void)        | null = null
  private warmupReject:   ((e: Error) => void) | null = null

  public  status: EngineStatus = 'idle'
  private statusListeners   = new Set<(s: EngineStatus) => void>()
  private progressListeners = new Set<(p: BootProgress) => void>()
  private readyListeners    = new Set<(v: EngineVersions) => void>()

  // workerFactory для dependency injection у тестах
  constructor(
    private readonly workerFactory: () => Worker = () =>
      new Worker(new URL('./pyodide.worker.ts', import.meta.url), { type: 'module' }),
  ) {}

  warmup(): Promise<void> {
    if (this.warmupPromise) return this.warmupPromise

    // Promise ПЕРЕД postMessage — щоб не пропустити READY/BOOT_ERROR
    this.warmupPromise = new Promise((resolve, reject) => {
      this.warmupResolve = resolve
      this.warmupReject  = reject
    })

    this.setStatus('booting')
    this.worker = this.workerFactory()
    this.worker.onmessage = this.handleMessage.bind(this)
    this.worker.onerror   = (event) => {
      this.setStatus('failed')
      this.warmupReject?.(new Error(event.message))
      this.warmupPromise = null
    }
    this.worker.postMessage({ type: 'BOOT' } satisfies ToWorker)

    return this.warmupPromise
  }

  run(spec: ExperimentSpec): Promise<RunResult> {
    return new Promise((resolve, reject) => {
      const requestId = ++this.requestCounter
      const pending: PendingRun = { requestId, spec, resolve, reject }

      this.latestRequestId = requestId

      // Скасовуємо те, що чекало в черзі (ще не стартувало у воркері)
      this.queued?.reject({ ok: false as const, message: 'cancelled' })
      this.queued = null

      if (this.isWorkerBusy) {
        // Reject running.promise, щоб воно не висіло.
        // Але НЕ terminate worker: CPU-bound Python не переривається; voркер доробить і повернеться.
        // Коли старий RESULT прийде, completeRun його обробить (звільнить busy-slot),
        // але не викличе settle (requestId != latestRequestId).
        this.running?.reject({ ok: false as const, message: 'cancelled' })
        this.queued = pending
        return
      }

      this.startRun(pending)
    })
  }

  private startRun(pending: PendingRun) {
    this.running      = pending
    this.isWorkerBusy = true
    this.setStatus('running')
    this.worker?.postMessage({
      type: 'TRAIN',
      requestId: pending.requestId,
      spec: pending.spec,
    } satisfies ToWorker)
  }

  private completeRun(
    requestId: number,
    settle: (pending: PendingRun) => void,
  ) {
    if (!this.running || requestId !== this.running.requestId) return

    const finished    = this.running
    this.running      = null
    this.isWorkerBusy = false

    // Settle тільки якщо це найновіший run (інакше — вже rejected у run())
    if (requestId === this.latestRequestId) {
      settle(finished)
    }

    // В будь-якому разі — запускаємо наступний або звільняємо статус
    if (this.queued) {
      const next  = this.queued
      this.queued = null
      this.startRun(next)
    } else {
      this.setStatus('ready')
    }
  }

  cancel() {
    this.running?.reject({ ok: false as const, message: 'cancelled' })
    this.queued?.reject({ ok: false as const, message: 'cancelled' })
    this.running = null
    this.queued  = null
    this.latestRequestId = 0
    this.isWorkerBusy    = false

    this.worker?.terminate()
    this.worker        = null
    this.warmupPromise = null
    this.setStatus('restarting')
    void this.warmup()
  }

  private handleMessage(e: MessageEvent<FromWorker>) {
    const msg = e.data
    switch (msg.type) {
      case 'BOOT_PROGRESS':
        this.progressListeners.forEach(cb => cb({ stage: msg.stage, pct: msg.pct }))
        break

      case 'READY':
        // Спочатку versions у Zustand (через readyListeners), потім status.
        // Так Header ніколи не бачить status='ready' із versions=null.
        this.readyListeners.forEach(cb => cb(msg.versions))
        this.warmupResolve?.()
        this.setStatus('ready')
        break

      case 'BOOT_ERROR':
        this.setStatus('failed')
        this.warmupReject?.(new Error(msg.message))
        break

      case 'RESULT':
        this.completeRun(
          msg.requestId,
          pending => pending.resolve(msg.result as RunResult),
        )
        break

      case 'RUN_ERROR':
        this.completeRun(
          msg.requestId,
          pending => pending.reject({
            ok: false,
            message: msg.message,
            pythonTraceback: msg.pythonTraceback,
          }),
        )
        break
    }
  }

  onStatusChange(cb: (s: EngineStatus) => void): () => void {
    this.statusListeners.add(cb); return () => this.statusListeners.delete(cb)
  }
  onProgress(cb: (p: BootProgress) => void): () => void {
    this.progressListeners.add(cb); return () => this.progressListeners.delete(cb)
  }
  onReady(cb: (v: EngineVersions) => void): () => void {
    this.readyListeners.add(cb); return () => this.readyListeners.delete(cb)
  }

  private setStatus(s: EngineStatus) {
    this.status = s
    this.statusListeners.forEach(cb => cb(s))
  }
}

export const engine = new EngineClient()
```

> **Про PING:** залишається для health-check (чи воркер живий), але НЕ є механізмом скасування. CPU-bound sklearn.fit не переривається повідомленнями. Hard cancel = `worker.terminate()` завжди.

---

## КРОК 10 — Zustand stores і buildSpec

### `src/store/engineStore.ts`

```ts
import { create } from 'zustand'
import type { EngineStatus, EngineVersions, BootProgress } from '../engine/protocol'

interface EngineState {
  status: EngineStatus
  bootProgress: BootProgress | null
  versions: EngineVersions | null
  setStatus:       (s: EngineStatus) => void
  setBootProgress: (p: BootProgress) => void
  setVersions:     (v: EngineVersions) => void
}

export const useEngineStore = create<EngineState>((set) => ({
  status:       'idle',
  bootProgress: null,
  versions:     null,
  setStatus:       (status)       => set({ status }),
  setBootProgress: (bootProgress) => set({ bootProgress }),
  setVersions:     (versions)     => set({ versions }),
}))
```

### `src/store/playgroundStore.ts`

```ts
const defaultState = {
  algorithmId: 'logistic-regression',
  datasetId:   'moons',
  datasetParams: { n_samples: 300, noise: 0.2 },
  params: {
    C:        1.0,
    penalty:  'l2',
    max_iter: 2000,
  },
  preprocessing: { scaler: 'none' as const, polynomialDegree: 1 },
  split: { testSize: 0.25, randomState: 42, stratify: true },
  autoTrain:    true,
  lastResult:   null as RunResult | null,
  lastError:    null as string | null,
  activeVizTab: 'decision-boundary',
}
```

Стор поверх `defaultState` — з actions, які викликають `usePlayground` (КРОК 13) і `ParamPanel`:

```ts
interface PlaygroundActions {
  setParam:        (name: string, value: unknown) => void
  setDatasetParam: (name: string, value: number) => void
  resetParams:     () => void
  setResult:       (r: RunResult) => void
  setError:        (e: string | null) => void
}

export const usePlaygroundStore = create<typeof defaultState & PlaygroundActions>((set) => ({
  ...defaultState,
  setParam:        (name, value) => set((s) => ({ params: { ...s.params, [name]: value } })),
  setDatasetParam: (name, value) => set((s) => ({ datasetParams: { ...s.datasetParams, [name]: value } })),
  resetParams:     () => set({ params: defaultState.params, datasetParams: defaultState.datasetParams }),
  setResult:       (lastResult) => set({ lastResult, lastError: null }),
  setError:        (lastError) => set({ lastError }),
}))
```

### `src/features/playground/buildSpec.ts`

```ts
export function buildSpec(
  state: PlaygroundState,
  algo: AlgorithmSpec,
  dataset: DatasetSpec,
): ExperimentSpec {
  // 1. defaults → 2. user values → 3. fixedParams (завжди перемагають)
  const withDefaults: Record<string, unknown> = {}
  for (const p of algo.params) { withDefaults[p.name] = p.default }

  const merged = { ...withDefaults, ...state.params, ...(algo.fixedParams ?? {}) }

  // Фільтруємо приховані параметри (visibleWhen не виконано)
  const filteredParams: Record<string, unknown> = {}
  for (const paramSpec of algo.params) {
    if (paramSpec.visibleWhen) {
      const controlVal = merged[paramSpec.visibleWhen.param]
      if (!paramSpec.visibleWhen.in.includes(controlVal as string | number | boolean)) continue
    }
    // hasOwnProperty щоб null-значення зберігались (не підміняти на default)
    const hasValue = Object.prototype.hasOwnProperty.call(merged, paramSpec.name)
    filteredParams[paramSpec.name] = hasValue ? merged[paramSpec.name] : paramSpec.default
  }
  // НЕ прибирати як «дублювання»: цикл вище йде лише по algo.params, а fixedParams
  // (solver, random_state) не є ParamSpec — без цього рядка вони випадуть із kwargs.
  Object.assign(filteredParams, algo.fixedParams ?? {})

  return {
    task: algo.task,
    dataset: {
      id:             dataset.id,
      kind:           dataset.kind as 'generator' | 'builtin',
      fn:             dataset.generator?.fn,
      loader:         dataset.loader,
      genParams:      state.datasetParams,
      useAllFeatures: false,
      // Phase 0: сід генератора датасета навмисно = сід спліту (один контрол в UI).
      // Розчепити, коли з'явиться окремий контрол сіду датасета (Фаза 1+).
      randomState:    state.split.randomState,
    },
    preprocessing: {
      scaler:           state.preprocessing.scaler,
      polynomialDegree: state.preprocessing.polynomialDegree,
    },
    split: state.split,
    algorithm: {
      id:          algo.id,
      sklearnClass: algo.sklearnClass,
      params:       filteredParams,
    },
    extras: ['decision-boundary'],
  }
}
```

### Preprocessing у Фазі 0

`preprocessing` передається в spec і runner.py — runner очікує `scaler='none'` і `degree=1` (інакше кидає `ValueError`). UI-панель передобробки — Фаза 1.

### Підключення в `App.tsx`

```tsx
useEffect(() => {
  const timer  = setTimeout(() => void engine.warmup(), 1000)
  const store  = useEngineStore.getState()
  const unsub1 = engine.onStatusChange(s => store.setStatus(s))
  const unsub2 = engine.onProgress(p  => store.setBootProgress(p))
  const unsub3 = engine.onReady(v     => store.setVersions(v))
  return () => { clearTimeout(timer); unsub1(); unsub2(); unsub3() }
}, [])
```

---

## КРОК 11 — UI-компоненти

### `src/lib/logScale.ts`

```ts
export function valueToSlider(value: number, min: number, max: number): number {
  return (Math.log10(value) - Math.log10(min)) / (Math.log10(max) - Math.log10(min))
}
export function sliderToValue(pos: number, min: number, max: number): number {
  return Math.pow(10, Math.log10(min) + pos * (Math.log10(max) - Math.log10(min)))
}
```

### `src/lib/debounce.ts`

`debounce` — **власна утиліта** (`01-architecture.md:117` передбачає її саме в `src/lib/`; lodash у стеку `02-tech-stack.md` немає — не додавати). Потрібен метод `.cancel()` для cleanup у `useEffect` (КРОК 13):

```ts
export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  ms: number,
): ((...args: A) => void) & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  const wrapped = (...args: A) => {
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
  wrapped.cancel = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }
  return wrapped
}
```

### `src/components/ParamControl.tsx`

Props: `spec: ParamSpec`, `value: unknown`, `onChange: (v: unknown) => void`, `allParams: Record<string, unknown>`.

- `visibleWhen` не виконано → `return null`
- `kind: 'number'` → Radix Slider + `<input type="number">` (логшкала через logScale.ts)
- `kind: 'int'` → Radix Slider + `<input type="number">`
- `kind: 'select'` → Radix Select з `spec.options`
- `kind: 'bool'` → Radix Switch
- Поруч з label — «?» → Radix Tooltip з `spec.short`

### `src/components/ParamPanel.tsx`

Primary-параметри відкрито; «Додатково» — Radix Collapsible для `tier: 'advanced'`; кнопка «Скинути параметри».

### `src/components/MetricBadge.tsx`

Props: `label: string`, `value: number`, `better?: 'higher' | 'lower'`. Форматує до 3 значущих цифр.

### `src/components/Header.tsx`

```tsx
// Optional chaining захищає від render між READY-event і Zustand update:
// readyListeners → setVersions → setStatus — порядок у handleMessage
// гарантує що versions вже є коли status стає 'ready',
// але guard лишаємо як захист від майбутніх рефакторингів.
{status === 'ready' && (
  <span>
    Готовий{versions?.sklearn ? ` (sklearn ${versions.sklearn})` : ''}
  </span>
)}
```

---

## КРОК 12 — Plotly (ліниво, через factory)

### Factory-підхід

```tsx
// src/viz/LazyPlot.tsx — окремий файл щоб Plotly не потрапив у main bundle
import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js-dist-min'
export default createPlotlyComponent(Plotly)
```

```tsx
// src/viz/DecisionBoundaryPlot.tsx
const Plot = lazy(() => import('./LazyPlot'))
```

### `src/viz/DecisionBoundaryPlot.tsx`

```tsx
export function DecisionBoundaryPlot({ result, darkMode }: Props) {
  const { decisionBoundary } = result.extras
  const { scene } = result

  const z2d: number[][] = useMemo(() => {
    if (!decisionBoundary) return []
    const { z, nx, ny } = decisionBoundary
    return Array.from({ length: ny }, (_, row) =>
      Array.from(z.slice(row * nx, (row + 1) * nx))
    )
  }, [decisionBoundary])

  const contourTrace = decisionBoundary ? {
    type: 'contour' as const,
    x: Array.from(decisionBoundary.xAxis),   // ← унікальні осі, не flat mesh
    y: Array.from(decisionBoundary.yAxis),
    z: z2d,
    showscale: false, opacity: 0.35,
    contours: { coloring: 'heatmap' as const },
    colorscale: 'RdBu',
  } : null

  const wrongMask = Array.from(scene.predTest).map((p, i) => p !== scene.labelsTest[i])

  // Фарбуємо за мітками класів — без цього межа є, але не зрозуміло які точки яких класів
  const trainTrace = {
    type: 'scatter' as const, mode: 'markers' as const,
    x: Array.from(scene.xTrain), y: Array.from(scene.yTrainCoord),
    marker: {
      symbol: 'circle', size: 7,
      color: Array.from(scene.labelsTrain),
      colorscale: 'RdBu',
    },
    name: 'Train',
  }
  const testTrace = {
    type: 'scatter' as const, mode: 'markers' as const,
    x: Array.from(scene.xTest), y: Array.from(scene.yTestCoord),
    marker: {
      symbol: 'diamond', size: 8,
      color: Array.from(scene.labelsTest),
      colorscale: 'RdBu',
      line: { color: 'white', width: 1 },
    },
    name: 'Test',
  }
  const wrongTrace = {
    type: 'scatter' as const, mode: 'markers' as const,
    x: Array.from(scene.xTest).filter((_, i) => wrongMask[i]),
    y: Array.from(scene.yTestCoord).filter((_, i) => wrongMask[i]),
    marker: { symbol: 'diamond', size: 8, line: { color: 'red', width: 2 } },
    name: 'Помилка',
  }

  const data = [contourTrace, trainTrace, testTrace, wrongTrace].filter(Boolean)

  const layout = {
    xaxis: { title: scene.featureNames[0] },
    yaxis: { title: scene.featureNames[1] },
    transition: { duration: 0 },
    paper_bgcolor: darkMode ? '#1f2937' : '#fff',
    plot_bgcolor:  darkMode ? '#1f2937' : '#fff',
    font: { color: darkMode ? '#f9fafb' : '#111' },
    margin: { t: 10, r: 10 },
  }

  const config = { displaylogo: false, modeBarButtonsToRemove: ['sendDataToCloud'] as any[] }

  return (
    <Suspense fallback={<div className="animate-pulse bg-gray-700 rounded h-full" />}>
      <Plot data={data as any} layout={layout} config={config}
            useResizeHandler style={{ width: '100%', height: '100%' }} />
    </Suspense>
  )
}
```

---

## КРОК 13 — Playground Page

### `src/features/playground/usePlayground.ts`

```ts
export function usePlayground() {
  const store   = usePlaygroundStore()
  const algo    = getAlgorithm(store.algorithmId)
  const dataset = getDataset(store.datasetId)
  const { status } = useEngineStore()
  // Другий шар latest-wins поверх EngineClient (той reject-ить застарілі рани як 'cancelled').
  // Тут — захист від setResult застарілим результатом; лишаємо свідомо як «пояс + підтяжки».
  const latestToken = useRef(0)

  const run = useCallback(async () => {
    const token = ++latestToken.current
    try {
      const spec   = buildSpec(store, algo, dataset)
      const result = await engine.run(spec)
      if (token === latestToken.current) {
        store.setResult(result)
        store.setError(null)
      }
    } catch (err: any) {
      if (token === latestToken.current && err?.message !== 'cancelled') {
        store.setError(err.message ?? String(err))
      }
    }
  }, [store, algo, dataset])

  // isRunning з engineStore — не дублювати в playgroundStore
  const isRunning = status === 'running'

  const debouncedRun = useMemo(() => debounce(run, 400), [run])

  useEffect(() => {
    if (store.autoTrain && algo.cost !== 'slow' && status === 'ready') {
      debouncedRun()
    }
    return () => debouncedRun.cancel()
  }, [
    store.autoTrain,
    store.params,
    store.datasetParams,
    algo.cost,
    status,      // ← обов'язково: якщо сторінка відкрилась до boot, перший autorun стартує після ready
    debouncedRun,
  ])

  return { run, isRunning, lastResult: store.lastResult, lastError: store.lastError }
}
```

### `src/features/playground/PlaygroundPage.tsx`

Три-колонковий layout:

**Ліва панель:**
- Акордеон «Дані»: датасет + генератор-параметри через ParamControl
- Акордеон «Параметри»: ParamPanel для logistic-regression
- Кнопка «▶ Тренувати» (disabled якщо `status !== 'ready'`)
- Тумблер «авто»
- **Preprocessing panel — ВІДСУТНЯ у Фазі 0** (Фаза 1)

**Центр:**
- `isRunning` → напівпрозорий overlay зі спінером (попередній результат залишається)
- `DecisionBoundaryPlot` (lazy)
- Рядок `MetricBadge`: accuracy, f1_macro, precision_macro, recall_macro + timingMs
- Попередження із `result.warnings`
- Блок помилки: червона картка + `lastError`

**Права панель:** заглушка «📖 Теорія (з'явиться у Фазі 1)»

---

## КРОК 14 — Три тестові файли

### `src/registry/registry.test.ts` — вже описаний у Кроці 5

### `src/engine/engine.test.ts` — тести EngineClient

**ManualMockWorker — ручний (не auto-emit setTimeout(0)):**
```ts
class ManualMockWorker {
  sentMessages: ToWorker[] = []
  private listener: ((e: { data: FromWorker }) => void) | null = null
  set onmessage(fn: any) { this.listener = fn }
  onerror: any = null
  emit(data: FromWorker) { this.listener?.({ data }) }
  postMessage(msg: ToWorker) { this.sentMessages.push(msg) }
  terminate() {}
}

function makeClient() {
  const worker = new ManualMockWorker()
  const client = new EngineClient(() => worker as unknown as Worker)
  return { worker, client }
}
```

**Тести:**
```ts
it('idle → booting → ready on BOOT→READY', () => {
  const { worker, client } = makeClient()
  client.warmup()
  expect(client.status).toBe('booting')
  worker.emit({ type: 'READY', versions: { pyodide: '0.27.5', sklearn: '1.6.1' } })
  expect(client.status).toBe('ready')
})

it('run() resolves when RESULT arrives with matching requestId', async () => {
  const { worker, client } = makeClient()
  client.warmup()
  worker.emit({ type: 'READY', versions: { pyodide: '0.27.5', sklearn: '1.6.1' } })
  const promise = client.run(mockSpec)
  worker.emit({ type: 'RESULT', requestId: 1, result: mockResult })
  await expect(promise).resolves.toEqual(mockResult)
  expect(client.status).toBe('ready')
})

it('stale RESULT (run 1 arrives after run 2 queued) frees slot and starts run 2', async () => {
  const { worker, client } = makeClient()
  client.warmup()
  worker.emit({ type: 'READY', versions: { pyodide: '0.27.5', sklearn: '1.6.1' } })

  const p1 = client.run(mockSpec)     // requestId=1, starts immediately
  const p2 = client.run(mockSpec)     // requestId=2, queues; p1 rejected('cancelled')
  await expect(p1).rejects.toMatchObject({ message: 'cancelled' })

  // RESULT requestId=1 arrives: frees busy, starts run 2 (requestId=2)
  worker.emit({ type: 'RESULT', requestId: 1, result: mockResult })
  expect(client.status).toBe('running')  // run 2 started

  // RESULT requestId=2 arrives: p2 resolves
  worker.emit({ type: 'RESULT', requestId: 2, result: mockResult })
  await expect(p2).resolves.toEqual(mockResult)
  expect(client.status).toBe('ready')
})

it('run() rejects on RUN_ERROR with pythonTraceback', async () => {
  const { worker, client } = makeClient()
  client.warmup()
  worker.emit({ type: 'READY', versions: { pyodide: '0.27.5', sklearn: '1.6.1' } })
  const promise = client.run(mockSpec)
  worker.emit({ type: 'RUN_ERROR', requestId: 1, message: 'err', pythonTraceback: 'tb' })
  await expect(promise).rejects.toMatchObject({ ok: false, pythonTraceback: 'tb' })
})

it('BOOT_ERROR sets status to failed', () => {
  const { worker, client } = makeClient()
  client.warmup()
  worker.emit({ type: 'BOOT_ERROR', message: 'network error' })
  expect(client.status).toBe('failed')
})
```

### `src/features/playground/buildSpec.test.ts` — тести buildSpec

```ts
it('hidden param (visibleWhen not met) excluded from algorithm.params', () => {
  // paramSpec: degree, visibleWhen: { param: 'kernel', in: ['poly'] }
  // state.params.kernel = 'rbf'
  // buildSpec(...).algorithm.params → нема 'degree'
})

it('fixedParams always win over user params', () => {
  // fixedParams: { solver: 'saga' }; state.params: { solver: 'lbfgs' }
  // result.algorithm.params.solver === 'saga'
})

it('fixedParams always in result regardless of visibleWhen', () => {
  // fixedParams є навіть без відповідного ParamSpec у algo.params
})

it('defaults applied for params missing from state.params', () => {
  // state.params = {} → result.algorithm.params.C === algo.params[0].default
})

it('null value preserved via hasOwnProperty (not replaced with default)', () => {
  // state.params.max_depth = null → null передається в params
})
```

---

## КРОК 15 — Закрити progress файл

Звірити `docs/progress/phase-0.md` зі списком критеріїв і зафіксувати результат.

---

## Три найризиковіших місця

### 1. `_result_arrays` — PyProxy lifecycle

`create_pyproxies: false` і `try/finally arrProxy.destroy()` — обов'язкова пара. Без `false` numpy arrays отримають окремі PyProxy, які треба окремо destroy-ити. Без `finally` — витік при будь-якій помилці `toJs()`. Після `toJs` — `arrObj` є plain object, доступ через `arrObj[k]` (не `arrObj.get(k)`).

### 2. Динамічний імпорт Pyodide

`/* @vite-ignore */` у `await import(PYODIDE_MJS_URL)` — пригнічує Vite-аналіз динамічного URL. Fallback — self-hosted module (не classic).

### 3. `visibleWhen` витік у sklearn

Прихований параметр не повинен потрапляти в kwargs. Єдине місце фільтрації — `buildSpec.ts`. Покривається тестом у `buildSpec.test.ts`.

---

## Ручний чекліст перед закриттям Фази 0

1. `npm run dev` → сайт відкрився, у консолі нема помилок
2. Хедер: «Завантаження…» → «Готовий (sklearn 1.6.1)» (версія відповідає пінові)
3. Network tab: тільки jsdelivr на старті, потім нічого зовнішнього
4. Слайдер **C** → UI не фрізиться, метрики оновлюються
5. 10 швидких рухів слайдером → тільки останній requestId доходить до результату
6. Ручна перевірка — **усі 4 метрики**:
   ```python
   from sklearn.datasets import make_moons
   from sklearn.linear_model import LogisticRegression
   from sklearn.model_selection import train_test_split
   from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
   X, y = make_moons(n_samples=300, noise=0.2, random_state=42)
   X_tr, X_te, y_tr, y_te = train_test_split(
       X, y, test_size=0.25, stratify=y, random_state=42
   )
   m = LogisticRegression(C=1.0, penalty='l2', solver='saga',
                          random_state=42, max_iter=2000)
   m.fit(X_tr, y_tr)
   y_pred = m.predict(X_te)
   print("accuracy:        ", accuracy_score(y_te, y_pred))
   print("f1_macro:        ", f1_score(y_te, y_pred, average='macro'))
   print("precision_macro: ", precision_score(y_te, y_pred, average='macro'))
   print("recall_macro:    ", recall_score(y_te, y_pred, average='macro'))
   # Кожне значення має збігатись із UI (до 3 зн. цифр)
   ```
   > LogReg на moons будує майже лінійну межу — точки фарбуються за класами, але boundary не вписується у форму «місяців». Нелінійні межі — Фаза 1 (SVM, KNN).
7. `npm run test` → registry.test.ts, engine.test.ts, buildSpec.test.ts — всі зелені
8. `npm run build` → без помилок
9. `npx serve -s dist` → відкривається і працює (`-s` / SPA fallback обов'язковий для BrowserRouter: без нього `/playground` при прямому refresh → 404)
10. DevTools → Memory → 20 retrain → нема очевидного росту (PyProxy не витікають)

---

## Definition of Done для Фази 0

1. `tsc --noEmit` — зелений
2. `npm run lint` — зелений
3. `npm run test` — зелений (3 тестових файли)
4. `npm run build` — зелений
5. `npx serve -s dist` — відкривається без помилок у консолі
6. Pyodide boot проходить у Chrome і Firefox
7. Перший ран на дефолтах повертає result без error
8. Слайдер C змінює spec і тригерить retrain (debounce 400ms)
9. 10 швидких змін C → у worker не накопичується 10 TRAIN, busy-slot звільняється після кожного завершення
10. Стале RESULT з старим requestId не resolve-ить жодного promise — тест `stale RESULT` зелений
11. Усі 4 метрики збігаються з локальним Python-чеком (seed 42)
12. Нема росту пам'яті після 20 retrain (DevTools heap snapshot)
