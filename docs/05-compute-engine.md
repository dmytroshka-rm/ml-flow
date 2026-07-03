# 05 — Движок обчислень (Pyodide у Web Worker)

## Компоненти

```
src/engine/
├── client.ts           # EngineClient — єдиний публічний API движка для UI
├── protocol.ts         # типи повідомлень main ↔ worker
├── pyodide.worker.ts   # код воркера (Vite: `new Worker(new URL(...), {type:'module'})`)
└── python/runner.py    # генеричний раннер, імпорт `?raw`
```

## Життєвий цикл воркера

1. **Boot (лінивий, але завчасний):** `EngineClient.warmup()` викликається з `App.tsx` через ~1 с після маунту (щоб не конкурувати з рендером). Воркер: `importScripts`/import pyodide → `loadPyodide()` → `loadPackage(["numpy","scikit-learn","pandas"])` → `runPython(RUNNER_SRC)` → шле `READY`.
2. **Прогрес буту:** воркер шле `BOOT_PROGRESS { stage: 'pyodide'|'packages'|'runner', pct }` → глобальний індикатор у хедері («Движок: завантаження… / готовий»).
3. **Run:** `TRAIN { requestId, spec }` → `RESULT { requestId, result }` або `RUN_ERROR { requestId, message, traceback }`.
4. **Скасування:** новий `TRAIN` до завершення попереднього → клієнт ігнорує майбутній результат старого `requestId` (останній виграє). Якщо потрібне жорстке скасування (t-SNE, MLP): `EngineClient.cancel()` → якщо воркер не відповів на `PING` за 2 с → `worker.terminate()` → створити новий воркер → `warmup()` знову (стан «Движок перезапускається…»).
5. **Черга:** максимум 1 активний ран; нові запити витісняють ті, що чекають (не накопичувати чергу — актуальний тільки останній стан слайдерів).

## Протокол (`protocol.ts`)

```ts
// main → worker
type ToWorker =
  | { type: 'BOOT' }
  | { type: 'TRAIN'; requestId: number; spec: ExperimentSpec }
  | { type: 'PING'; id: number };

// worker → main
type FromWorker =
  | { type: 'BOOT_PROGRESS'; stage: string; pct: number }
  | { type: 'READY'; versions: { pyodide: string; sklearn: string } }
  | { type: 'BOOT_ERROR'; message: string }
  | { type: 'RESULT'; requestId: number; result: RunResultTransfer }
  | { type: 'RUN_ERROR'; requestId: number; message: string; traceback?: string }
  | { type: 'PROGRESS'; requestId: number; pct: number; note?: string }  // для slow-алгоритмів
  | { type: 'PONG'; id: number };
```

Великі масиви (`Float64Array` сіток/точок) передавати як **transferable** (`postMessage(msg, [buf1, buf2…])`) — без копіювання.

## EngineClient — публічний API

```ts
class EngineClient {
  status: 'idle' | 'booting' | 'ready' | 'running' | 'restarting' | 'failed';
  warmup(): Promise<void>;
  run(spec: ExperimentSpec): Promise<RunResult>;   // reject з RunError; авто-скасування попереднього
  onStatusChange(cb): Unsubscribe;
  onProgress(cb): Unsubscribe;
}
export const engine = new EngineClient(); // синглтон; статус дублюється в engineStore (Zustand)
```

## runner.py — генеричний Python-раннер

Одна точка входу; **жодних if-ів на конкретні алгоритми** — тільки на декларативні прапорці зі spec.

```python
import json, time, importlib
import numpy as np
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn import metrics as M

ALLOWED_MODULES = ("sklearn.",)   # безпека: інстанціюємо лише sklearn-класи

def resolve_class(path):
    assert path.startswith(ALLOWED_MODULES), f"Заборонений клас: {path}"
    module, cls = path.rsplit(".", 1)
    return getattr(importlib.import_module(module), cls)

def build_dataset(ds_spec):  # генератори make_* / лоадери load_* зі sklearn.datasets
    ...

def build_pipeline(spec):
    steps = []
    # scaler за spec["preprocessing"]["scaler"]
    # PolynomialFeatures якщо degree > 1
    Est = resolve_class(spec["algorithm"]["sklearnClass"])
    steps.append(("model", Est(**spec["algorithm"]["params"])))
    return Pipeline(steps)

def compute_metrics(task, y_true, y_pred, proba, model, X): ...
def compute_extras(kinds, model, pipeline, X_tr, X_te, y_tr, y_te, task): ...
    # decision-boundary: meshgrid по 2 обраних ознаках з падінгом 10%,
    #   роздільність 100x100 (150x150 для fast-алгоритмів), pipeline.predict
    #   по сітці; для proba-surface — predict_proba[:, 1] (бінарна) або max proba
    # regression-curve: linspace(min,max,300) по одній ознаці
    # tree-structure: рекурсивний обхід model.tree_ → JSON (обрізати глибину > 8
    #   для рендера, повідомити truncated=True)
    # sweep: sklearn.model_selection.validation_curve
    # learning-curve / cv: відповідні функції sklearn

def run_experiment(spec_json: str) -> str:
    spec = json.loads(spec_json)
    t0 = time.perf_counter()
    ...
    return json.dumps(result_without_arrays)   # великі масиви — окремо, див. нижче
```

**Серіалізація результату:** словник з двома частинами — (1) JSON-рядок для скалярів/структур; (2) великі numpy-масиви повертаються як окремі об'єкти через `pyodide.globals` → у воркері конвертуються `.toJs()` → `Float64Array` → transferable. Простіше правило для реалізатора: масиви < 1000 елементів можна класти прямо в JSON (списки), більші — тільки typed arrays.

### Кластеризація і dim-reduction у раннері
- Кластеризація: без train/test split — fit на всіх даних; `labels_` як передбачення; silhouette по всіх точках.
- Dim reduction: `fit_transform` → 2D-проєкція стає `scene`-координатами; справжні мітки (якщо є) — для фарбування.
- Це керується полем `task` — ЄДИНЕ допустиме розгалуження в раннері (4 гілки за типом задачі).

## Продуктивність і ліміти (жорсткі правила)

| Що | Ліміт |
|---|---|
| Розмір датасета | ≤ 5000 рядків глобально; ≤ 1500 для t-SNE/Spectral (з reg. constraints) |
| Сітка межі рішень | 100×100 деф.; не більше 150×150 |
| Дебаунс авто-ретрену | 400 мс; авто-ретрен вимкнено для cost='slow' (тільки кнопка) |
| Тайм-аут рану | 60 с → RUN_ERROR і пропозиція зменшити дані/параметри |
| Крива регресії | 300 точок |

## Обробка помилок

- **Помилки sklearn** (несумісні параметри, неконвергенція): перехопити traceback, показати людською мовою (мапа типових помилок → укр. пояснення, напр. ConvergenceWarning → «Модель не встигла зійтися — збільш max_iter»), traceback — у розгортаємому блоці.
- **BOOT_ERROR** (немає мережі до CDN): екран «Не вдалося завантажити движок» + кнопка повтору. Каталог і теорія при цьому ПРАЦЮЮТЬ.
- Python warnings (`warnings.catch_warnings`) збирати і повертати в `result.warnings: string[]` — показувати жовтим бейджем.

## Тестованість

- `protocol.ts` і `client.ts` покрити Vitest з мок-воркером (fake postMessage): порядок повідомлень, витіснення запитів, ігнор застарілих requestId, рестарт після зависання.
- `runner.py` перевіряється інтеграційно вручну (чекліст Фази 0) — юніт-тестів Python у CI немає (немає Python-оточення), тому раннер тримати максимально простим і генеричним.
