import type {
  ExperimentSpec,
  RunResult,
  RunErrorCode,
  AnalysisRequest,
  AnalysisResult,
} from '../registry/types'

// CSV-датасет реєструється у воркері один раз (копією, не transfer — рев'ю P0-detach).
export interface CsvPayload {
  token: string
  xBuffer: ArrayBuffer
  nRows: number
  nFeatures: number
  yBuffer: ArrayBuffer
  yDtype: 'float64' | 'int32'
  task: 'classification' | 'regression'
  featureNames: string[]
  targetName: string
  targetClasses?: string[]
}

// main → worker
export type ToWorker =
  | { type: 'BOOT' }
  | { type: 'TRAIN'; requestId: number; spec: ExperimentSpec }
  | { type: 'ANALYZE'; requestId: number; spec: ExperimentSpec; analysis: AnalysisRequest }
  | { type: 'REGISTER_CSV'; payload: CsvPayload }
  | { type: 'UNREGISTER_CSV'; token: string }
  | { type: 'PING'; id: number }

// worker → main
export type FromWorker =
  | { type: 'BOOT_PROGRESS'; stage: BootStage; pct: number }
  | { type: 'READY'; versions: EngineVersions }
  | { type: 'BOOT_ERROR'; message: string }
  | { type: 'RESULT'; requestId: number; result: RunResultTransfer }
  // ANALYSIS_RESULT (Ф4): другий канал; малі масиви → JSON, без transferables.
  | { type: 'ANALYSIS_RESULT'; requestId: number; result: AnalysisResult; timingMs?: number }
  | {
      type: 'RUN_ERROR'
      requestId: number
      // Воркер/runner класифікує: 'validation-error' (наш ValueError-guard) vs 'python-error'.
      // Обслуговує і TRAIN, і ANALYZE (pending job знає свій kind).
      code: 'python-error' | 'validation-error'
      message: string
      pythonTraceback?: string
    }
  // Прогрес свіпу «N з M» (Ф4): done/total — точні, pct — похідний.
  | { type: 'PROGRESS'; requestId: number; pct: number; done?: number; total?: number; note?: string }
  | { type: 'CSV_REGISTERED'; token: string }
  | { type: 'PONG'; id: number }

export type BootStage = 'pyodide' | 'packages' | 'runner'

export type EngineStatus =
  | 'idle'
  | 'booting'
  | 'ready'
  | 'running'
  | 'restarting'
  | 'failed'

export interface EngineVersions {
  pyodide: string
  sklearn: string
}

// Використовується у progressListeners і в Header
export interface BootProgress {
  stage: BootStage
  pct: number
}

// runSeq присвоює EngineClient на успішний RESULT (1.3), тож воркер його не шле.
export type RunResultTransfer = Omit<RunResult, 'runSeq'>

// Реекспорт для клієнта, який мапить RUN_ERROR.code → RunError.code.
export type { RunErrorCode }
