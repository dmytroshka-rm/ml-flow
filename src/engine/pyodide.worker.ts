import RUNNER_SRC from './python/runner.py?raw'
import type { ToWorker, FromWorker, RunResultTransfer } from './protocol'

// Форма скалярів extras із runner (масиви приходять окремо через _result_arrays).
interface ExtrasShape {
  decisionBoundary?: { nx: number; ny: number; kind?: 'class-region' | 'cluster-region' }
  probaSurface?: {
    nx: number
    ny: number
    mode: 'p1' | 'confidence'
    classLabel?: string | null
    kind?: 'class-proba' | 'cluster-responsibility'
  }
  confusionMatrix?: { matrix: number[][]; labels: string[] }
  rocAuc?: number
  regressionCurve?: boolean // самі масиви — у regCurveX/Y
  featureImportance?: { names: string[]; values: number[] }
  coefficients?: {
    names: string[]
    values: number[]
    intercept: number | number[]
    aggregation: 'none' | 'l2-norm-over-outputs'
  }
  treeStructure?: unknown // TreeNodeJson (валідовано у runner)
  treeClassNames?: string[]
  lossCurve?: number[]
  // Unsupervised (Ф3): масиви — у centroidsX/Y, silhouetteValues; тут — гейти/скаляри.
  centroids?: boolean
  silhouette?: boolean
  silhouetteAvg?: number
  explainedVariance?: { ratios: number[]; cumulative: number[] }
}

interface SceneMeta {
  labelsTrainDType: 'int32' | 'float64' | 'empty'
  labelsSemantic: 'cluster' | 'class' | 'continuous' | 'none'
}

// Phase 0 pinned: Pyodide 0.27.5 => scikit-learn 1.6.1.
// Не міняти без повторного ручного metrics check і оновлення penalty-коментаря.
const PYODIDE_VERSION = 'v0.27.5'
const PYODIDE_BASE_URL = `https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full/`
const PYODIDE_MJS_URL = `${PYODIDE_BASE_URL}pyodide.mjs`

// Мінімальний тип Pyodide — повних типів нема (вантажиться з CDN у рантаймі).
interface PyProxyArrays {
  toJs(opts: {
    dict_converter: (entries: Iterable<[unknown, unknown]>) => object
    create_pyproxies: boolean
  }): Record<string, unknown>
  destroy(): void
}
interface Pyodide {
  version: string
  loadPackage(packages: string[]): Promise<void>
  runPython(code: string): string
  runPythonAsync(code: string): Promise<string>
  // set — для реєстрації __emit_progress__ (Ф4); get — читання _result_arrays (сцена).
  globals: { get(name: string): PyProxyArrays; set(name: string, value: unknown): void }
}
type LoadPyodide = (opts: { indexURL: string }) => Promise<Pyodide>

let pyodide: Pyodide | null = null

function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const msg = e.data
  switch (msg.type) {
    case 'BOOT':
      await handleBoot()
      break
    case 'TRAIN':
      await handleTrain(msg)
      break
    case 'ANALYZE':
      await handleAnalyze(msg)
      break
    case 'REGISTER_CSV':
      handleRegisterCsv(msg)
      break
    case 'UNREGISTER_CSV':
      if (pyodide) {
        pyodide.globals.set('__unreg_token__', msg.token)
        pyodide.runPython('unregister_csv(__unreg_token__)')
      }
      break
    case 'PING':
      post({ type: 'PONG', id: msg.id })
      break
  }
}

// REGISTER_CSV (Ф5): X/y приходять окремими буферами (копією); зберігаємо у Python-глобалі під token.
function handleRegisterCsv({ payload }: Extract<ToWorker, { type: 'REGISTER_CSV' }>) {
  if (!pyodide) return
  const x = new Float64Array(payload.xBuffer)
  const y = payload.yDtype === 'float64' ? new Float64Array(payload.yBuffer) : new Int32Array(payload.yBuffer)
  pyodide.globals.set('__csv_x__', x)
  pyodide.globals.set('__csv_y__', y)
  const names = JSON.stringify(payload.featureNames)
  const yInt = payload.yDtype === 'int32' ? 'True' : 'False'
  pyodide.runPython(
    `register_csv(${JSON.stringify(payload.token)}, __csv_x__, __csv_y__, ${payload.nRows}, ${payload.nFeatures}, ${names}, ${yInt})`,
  )
  post({ type: 'CSV_REGISTERED', token: payload.token })
}

// ANALYZE (Ф4): криві навчання. Результат — чистий JSON (без _result_arrays/transferables).
async function handleAnalyze({
  requestId,
  spec,
  analysis,
}: Extract<ToWorker, { type: 'ANALYZE' }>) {
  if (!pyodide) {
    post({ type: 'RUN_ERROR', requestId, code: 'python-error', message: 'Движок ще не готовий' })
    return
  }
  const py = pyodide
  const q = (s: string) => JSON.stringify(s)
  try {
    // __emit_progress__ шле PROGRESS наживо: postMessage із зайнятого воркера доходить
    // до вільного main-thread. Замикання несе поточний requestId.
    py.globals.set('__emit_progress__', (done: number, total: number) =>
      post({
        type: 'PROGRESS',
        requestId,
        done,
        total,
        pct: total > 0 ? Math.round((done / total) * 100) : 0,
        note: `${done} з ${total}`,
      }),
    )
    const raw = await py.runPythonAsync(
      `run_analysis(${q(JSON.stringify(spec))}, ${q(JSON.stringify(analysis))})`,
    )
    const envelope = JSON.parse(raw) as
      | { ok: true; result: unknown; timingMs?: number }
      | { ok: false; code: 'validation-error' | 'python-error'; message: string; traceback?: string }
    if (envelope.ok === false) {
      post({
        type: 'RUN_ERROR',
        requestId,
        code: envelope.code,
        message: envelope.message,
        pythonTraceback: envelope.traceback,
      })
      return
    }
    post({
      type: 'ANALYSIS_RESULT',
      requestId,
      result: envelope.result as Extract<FromWorker, { type: 'ANALYSIS_RESULT' }>['result'],
      timingMs: envelope.timingMs,
    })
  } catch (err: unknown) {
    post({ type: 'RUN_ERROR', requestId, code: 'python-error', message: errMessage(err) })
  } finally {
    // Не тримати замикання з requestId між ранами (Python None, не JS undefined).
    py.runPython('__emit_progress__ = None')
  }
}

async function handleBoot() {
  try {
    post({ type: 'BOOT_PROGRESS', stage: 'pyodide', pct: 10 })
    const mod = (await import(/* @vite-ignore */ PYODIDE_MJS_URL)) as {
      loadPyodide: LoadPyodide
    }
    pyodide = await mod.loadPyodide({ indexURL: PYODIDE_BASE_URL })

    post({ type: 'BOOT_PROGRESS', stage: 'packages', pct: 40 })
    // Phase 0: тільки numpy + scikit-learn.
    // 🔻 Відхилення від 05-compute-engine.md:15 (там boot вантажить і pandas):
    // pandas відкладено до Phase 2+ (CSV / builtin датасети з DataFrame) — швидший boot.
    // Зафіксовано в docs/progress/deviations.md #3.
    await pyodide.loadPackage(['numpy', 'scikit-learn'])

    post({ type: 'BOOT_PROGRESS', stage: 'runner', pct: 90 })
    await pyodide.runPythonAsync(RUNNER_SRC)

    const sklearnVer = pyodide.runPython('import sklearn; sklearn.__version__')
    post({
      type: 'READY',
      versions: { pyodide: pyodide.version, sklearn: sklearnVer },
    })
  } catch (err: unknown) {
    post({ type: 'BOOT_ERROR', message: errMessage(err) })
  }
}

async function handleTrain({
  requestId,
  spec,
}: Extract<ToWorker, { type: 'TRAIN' }>) {
  if (!pyodide) {
    post({
      type: 'RUN_ERROR',
      requestId,
      code: 'python-error',
      message: 'Движок ще не готовий',
    })
    return
  }
  const py = pyodide
  try {
    const specJson = JSON.stringify(spec)
    const resultJson = await py.runPythonAsync(
      `run_experiment(${JSON.stringify(specJson)})`,
    )
    const scalars = JSON.parse(resultJson) as
      | {
          ok: true
          timingMs: number
          metrics: Record<string, number>
          metricsTrain?: Record<string, number> | null
          warnings?: string[]
          scene: { featureNames: [string, string] }
          sceneMeta: SceneMeta
          extrasShape: ExtrasShape
        }
      | { ok: false; code: 'validation-error' | 'python-error'; message: string; traceback?: string }

    // runner сам зловив помилку і класифікував її (validation-error vs python-error).
    if (scalars.ok === false) {
      post({
        type: 'RUN_ERROR',
        requestId,
        code: scalars.code,
        message: scalars.message,
        pythonTraceback: scalars.traceback,
      })
      return
    }

    // Читаємо масиви з Python-глобала через pyodide.globals.
    // dict_converter: Object.fromEntries → plain object (НЕ Map!), доступ через [].
    // create_pyproxies: false → numpy arrays конвертуються прямо в TypedArray.
    const arrProxy = py.globals.get('_result_arrays')
    let arrObj: Record<string, unknown>
    try {
      arrObj = arrProxy.toJs({
        dict_converter: Object.fromEntries,
        create_pyproxies: false,
      })
    } finally {
      arrProxy.destroy() // ← завжди, навіть при помилці toJs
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

    const xTrain = toF64('xTrain')
    const yTrainCoord = toF64('yTrainCoord')
    const xTest = toF64('xTest')
    const yTestCoord = toF64('yTestCoord')
    // Гейт dtype міток за sceneMeta (K3.1): regression/continuous → Float64, інакше Int32.
    // Це також коректно читає регресійні labels* (раніше завжди toI32 — латентний недогляд).
    const labelsF64 = scalars.sceneMeta.labelsTrainDType === 'float64'
    const labelsTrain = labelsF64 ? toF64('labelsTrain') : toI32('labelsTrain')
    const labelsTest = labelsF64 ? toF64('labelsTest') : toI32('labelsTest')
    const predTest = labelsF64 ? toF64('predTest') : toI32('predTest')
    const dbXAxis = toF64('dbXAxis')
    const dbYAxis = toF64('dbYAxis')
    const dbZ = toI32('dbZ')
    const dbProbaZ = toF64('dbProbaZ')
    const rocFpr = toF64('rocFpr')
    const rocTpr = toF64('rocTpr')
    const prPrecision = toF64('prPrecision')
    const prRecall = toF64('prRecall')
    const regCurveX = toF64('regCurveX')
    const regCurveY = toF64('regCurveY')
    const centroidsX = toF64('centroidsX')
    const centroidsY = toF64('centroidsY')
    const silhouetteValues = toF64('silhouetteValues')

    const shape = scalars.extrasShape
    const extras: RunResultTransfer['extras'] = {}
    if (dbZ.length > 0 && shape.decisionBoundary) {
      extras.decisionBoundary = {
        xAxis: dbXAxis,
        yAxis: dbYAxis,
        z: dbZ,
        nx: shape.decisionBoundary.nx,
        ny: shape.decisionBoundary.ny,
        kind: shape.decisionBoundary.kind,
      }
    }
    if (dbProbaZ.length > 0 && shape.probaSurface) {
      extras.probaSurface = {
        xAxis: dbXAxis,
        yAxis: dbYAxis,
        z: dbProbaZ,
        nx: shape.probaSurface.nx,
        ny: shape.probaSurface.ny,
        mode: shape.probaSurface.mode,
        classLabel: shape.probaSurface.classLabel ?? undefined,
        kind: shape.probaSurface.kind,
      }
    }
    if (shape.confusionMatrix) {
      extras.confusionMatrix = shape.confusionMatrix
    }
    if (rocFpr.length > 0 && shape.rocAuc !== undefined) {
      extras.rocCurve = { fpr: rocFpr, tpr: rocTpr, auc: shape.rocAuc }
    }
    if (prPrecision.length > 0) {
      extras.prCurve = { precision: prPrecision, recall: prRecall }
    }
    if (regCurveX.length > 0 && shape.regressionCurve) {
      extras.regressionCurve = { x: regCurveX, y: regCurveY }
    }
    // JSON-extras: гейт за наявністю самого поля (не за формою typed-array). #2.5
    if (shape.featureImportance) extras.featureImportance = shape.featureImportance
    if (shape.coefficients) extras.coefficients = shape.coefficients
    if (shape.treeStructure) {
      extras.treeStructure = shape.treeStructure as RunResultTransfer['extras']['treeStructure']
      extras.treeClassNames = shape.treeClassNames
    }
    if (shape.lossCurve?.length) extras.lossCurve = shape.lossCurve
    // Unsupervised (Ф3): гейт за наявністю поля/масиву.
    if (centroidsX.length > 0 && shape.centroids) {
      extras.centroids = { x: centroidsX, y: centroidsY }
    }
    if (silhouetteValues.length > 0 && shape.silhouette) {
      extras.silhouette = { values: silhouetteValues, avg: shape.silhouetteAvg ?? 0 }
    }
    if (shape.explainedVariance) extras.explainedVariance = shape.explainedVariance

    const result: RunResultTransfer = {
      ok: true,
      timingMs: scalars.timingMs,
      metrics: scalars.metrics,
      metricsTrain: scalars.metricsTrain ?? undefined,
      warnings: scalars.warnings ?? [],
      scene: {
        xTrain,
        yTrainCoord,
        xTest,
        yTestCoord,
        labelsTrain,
        labelsTest,
        predTest,
        featureNames: scalars.scene.featureNames,
      },
      sceneMeta: scalars.sceneMeta,
      extras,
    }

    const transferables: Transferable[] = [
      xTrain,
      yTrainCoord,
      xTest,
      yTestCoord,
      labelsTrain,
      labelsTest,
      predTest,
      dbXAxis,
      dbYAxis,
      dbZ,
      dbProbaZ,
      rocFpr,
      rocTpr,
      prPrecision,
      prRecall,
      regCurveX,
      regCurveY,
      centroidsX,
      centroidsY,
      silhouetteValues,
    ].map((a) => a.buffer)

    self.postMessage(
      { type: 'RESULT', requestId, result } satisfies FromWorker,
      transferables,
    )
  } catch (err: unknown) {
    // Помилка поза runner-ом (напр. збій toJs/Pyodide) → python-error.
    post({
      type: 'RUN_ERROR',
      requestId,
      code: 'python-error',
      message: errMessage(err),
      pythonTraceback: String(err),
    })
  }
}

function post(msg: FromWorker) {
  self.postMessage(msg)
}
