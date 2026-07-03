import type {
  ExperimentSpec,
  RunResult,
  RunError,
  AnalysisRequest,
  AnalysisResult,
} from '../registry/types'
import type {
  ToWorker,
  FromWorker,
  EngineStatus,
  EngineVersions,
  BootProgress,
  CsvPayload,
} from './protocol'

// Прогрес свіпу (Ф4): «N з M» під час validation-curve/elbow.
export interface RunProgress {
  pct: number
  done?: number
  total?: number
  note?: string
}

// Один активний job — сцена (train) АБО крива (analyze). Ділять single-slot latest-wins.
type PendingJob =
  | {
      requestId: number
      kind: 'train'
      spec: ExperimentSpec
      resolve: (r: RunResult) => void
      reject: (e: RunError) => void
    }
  | {
      requestId: number
      kind: 'analyze'
      spec: ExperimentSpec
      analysis: AnalysisRequest
      resolve: (r: AnalysisResult) => void
      reject: (e: RunError) => void
      onProgress?: (p: RunProgress) => void
    }

// Таймаут одного тренування (05:116). Стук у 60с без результату = застряг → рестарт воркера.
const TIMEOUT_MS = 60_000

function cancelledError(): RunError {
  return { ok: false, code: 'cancelled', message: 'cancelled' }
}

export class EngineClient {
  private running: PendingJob | null = null // те, що зараз у воркері
  private queued: PendingJob | null = null // наступний, чекає на running
  private latestRequestId = 0 // id найновішого run()
  private isWorkerBusy = false
  private timeoutTimer: ReturnType<typeof setTimeout> | null = null

  private requestCounter = 0
  private runSeqCounter = 0 // монотонний, присвоюється успішному RESULT (#26)
  private worker: Worker | null = null

  private warmupPromise: Promise<void> | null = null
  private warmupResolve: (() => void) | null = null
  private warmupReject: ((e: Error) => void) | null = null

  // CSV register-once: канонічні payload-и (не detach-нуться — шлемо structured-clone копію).
  private csvRegistry = new Map<string, CsvPayload>()
  private workerKnownTokens = new Set<string>() // що знає ПОТОЧНИЙ воркер; очищається на рестарт

  public status: EngineStatus = 'idle'
  private statusListeners = new Set<(s: EngineStatus) => void>()
  private progressListeners = new Set<(p: BootProgress) => void>()
  private readyListeners = new Set<(v: EngineVersions) => void>()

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
      this.warmupReject = reject
    })

    this.setStatus('booting')
    this.worker = this.workerFactory()
    this.worker.onmessage = this.handleMessage.bind(this)
    this.worker.onerror = (event) => {
      this.setStatus('failed')
      this.warmupReject?.(new Error(event.message))
      this.warmupPromise = null
    }
    this.worker.postMessage({ type: 'BOOT' } satisfies ToWorker)

    return this.warmupPromise
  }

  run(spec: ExperimentSpec): Promise<RunResult> {
    return new Promise<RunResult>((resolve, reject) => {
      this.enqueue({ requestId: ++this.requestCounter, kind: 'train', spec, resolve, reject })
    })
  }

  /**
   * Другий канал (Ф4): криві навчання. Latest-wins разом із run() — обирає usePlayground
   * за активною вкладкою, тож scene і analyze ніколи не dispatch-яться в одному тіку.
   */
  analyze(
    spec: ExperimentSpec,
    analysis: AnalysisRequest,
    onProgress?: (p: RunProgress) => void,
  ): Promise<AnalysisResult> {
    return new Promise<AnalysisResult>((resolve, reject) => {
      this.enqueue({
        requestId: ++this.requestCounter,
        kind: 'analyze',
        spec,
        analysis,
        resolve,
        reject,
        onProgress,
      })
    })
  }

  private enqueue(job: PendingJob) {
    this.latestRequestId = job.requestId

    // Скасовуємо те, що чекало в черзі (ще не стартувало у воркері)
    this.queued?.reject(cancelledError())
    this.queued = null

    if (this.isWorkerBusy) {
      // Reject running.promise, щоб воно не висіло.
      // Але НЕ terminate worker: CPU-bound Python не переривається; воркер доробить.
      // Коли старий RESULT/ANALYSIS_RESULT прийде, completeRun звільнить busy-slot,
      // але не викличе settle (requestId != latestRequestId) — stale-результат ігнорується.
      this.running?.reject(cancelledError())
      this.queued = job
      return
    }

    this.startRun(job)
  }

  /** Реєстрація CSV у воркері (копією — postMessage без transfer-list клонує, канонічна лишається живою). */
  registerCsv(payload: CsvPayload) {
    this.csvRegistry.set(payload.token, payload)
    if (this.worker) {
      this.worker.postMessage({ type: 'REGISTER_CSV', payload } satisfies ToWorker)
      this.workerKnownTokens.add(payload.token)
    }
  }

  unregisterCsv(token: string) {
    this.csvRegistry.delete(token)
    if (this.worker && this.workerKnownTokens.has(token)) {
      this.worker.postMessage({ type: 'UNREGISTER_CSV', token } satisfies ToWorker)
      this.workerKnownTokens.delete(token)
    }
  }

  /** Перед train/analyze із kind:'csv' — переконатись, що поточний воркер знає token (рестарт стирає глобал). */
  private ensureCsvRegistered(spec: ExperimentSpec) {
    const token = spec.dataset.kind === 'csv' ? spec.dataset.token : undefined
    if (!token || this.workerKnownTokens.has(token)) return
    const payload = this.csvRegistry.get(token)
    if (payload && this.worker) {
      this.worker.postMessage({ type: 'REGISTER_CSV', payload } satisfies ToWorker)
      this.workerKnownTokens.add(token)
    }
  }

  private startRun(job: PendingJob) {
    this.running = job
    this.isWorkerBusy = true
    this.setStatus('running')
    this.armTimeout()
    this.ensureCsvRegistered(job.spec) // FIFO: REGISTER_CSV перед TRAIN/ANALYZE
    if (job.kind === 'train') {
      this.worker?.postMessage({
        type: 'TRAIN',
        requestId: job.requestId,
        spec: job.spec,
      } satisfies ToWorker)
    } else {
      this.worker?.postMessage({
        type: 'ANALYZE',
        requestId: job.requestId,
        spec: job.spec,
        analysis: job.analysis,
      } satisfies ToWorker)
    }
  }

  private completeRun(requestId: number, settle: (pending: PendingJob) => void) {
    if (!this.running || requestId !== this.running.requestId) return

    const finished = this.running
    this.running = null
    this.isWorkerBusy = false
    this.clearTimeout()

    // Settle тільки якщо це найновіший run (інакше — вже rejected у run())
    if (requestId === this.latestRequestId) {
      settle(finished)
    }

    // В будь-якому разі — запускаємо наступний або звільняємо статус
    if (this.queued) {
      const next = this.queued
      this.queued = null
      this.startRun(next)
    } else {
      this.setStatus('ready')
    }
  }

  /** Публічне скасування (кнопка «Скасувати»). Reject один раз із code (#34, #14). */
  cancel(reason: 'cancelled' | 'timeout' = 'cancelled') {
    const err: RunError =
      reason === 'timeout'
        ? { ok: false, code: 'timeout', message: 'Тренування перевищило 60 секунд' }
        : cancelledError()
    this.running?.reject(err)
    this.queued?.reject(err)
    this.running = null
    this.queued = null
    this.hardRestart()
  }

  private armTimeout() {
    this.clearTimeout()
    this.timeoutTimer = setTimeout(() => this.cancel('timeout'), TIMEOUT_MS)
  }

  private clearTimeout() {
    if (this.timeoutTimer !== null) {
      clearTimeout(this.timeoutTimer)
      this.timeoutTimer = null
    }
  }

  /** Термінація + рестарт воркера. Стан рану вже очищено викликачем. */
  private hardRestart() {
    this.clearTimeout()
    this.latestRequestId = 0
    this.isWorkerBusy = false
    this.worker?.terminate()
    this.worker = null
    this.warmupPromise = null
    this.workerKnownTokens.clear() // новий воркер не знає жодного CSV-токена
    this.setStatus('restarting')
    void this.warmup()
  }

  private handleMessage(e: MessageEvent<FromWorker>) {
    const msg = e.data
    switch (msg.type) {
      case 'BOOT_PROGRESS':
        this.progressListeners.forEach((cb) => cb({ stage: msg.stage, pct: msg.pct }))
        break

      case 'READY':
        // Ре-реєстрація всіх CSV після (пере)завантаження воркера (рев'ю C7).
        this.csvRegistry.forEach((payload, token) => {
          if (!this.workerKnownTokens.has(token)) {
            this.worker?.postMessage({ type: 'REGISTER_CSV', payload } satisfies ToWorker)
            this.workerKnownTokens.add(token)
          }
        })
        // Спочатку versions (через readyListeners), потім status.
        // Так Header ніколи не бачить status='ready' із versions=null.
        this.readyListeners.forEach((cb) => cb(msg.versions))
        this.warmupResolve?.()
        this.setStatus('ready')
        break

      case 'BOOT_ERROR':
        this.setStatus('failed')
        this.warmupReject?.(new Error(msg.message))
        break

      case 'RESULT':
        this.completeRun(msg.requestId, (pending) => {
          if (pending.kind !== 'train') return // захист: RESULT лише для train-job
          // runSeq присвоює клієнт (не воркер): інкремент на кожен успішний RESULT.
          const full: RunResult = { ...msg.result, runSeq: ++this.runSeqCounter }
          pending.resolve(full)
        })
        break

      case 'ANALYSIS_RESULT':
        this.completeRun(msg.requestId, (pending) => {
          if (pending.kind !== 'analyze') return
          pending.resolve(msg.result)
        })
        break

      case 'PROGRESS':
        // Прогрес — лише для поточного analyze-job (за requestId).
        if (
          this.running &&
          this.running.kind === 'analyze' &&
          this.running.requestId === msg.requestId
        ) {
          this.running.onProgress?.({
            pct: msg.pct,
            done: msg.done,
            total: msg.total,
            note: msg.note,
          })
        }
        break

      case 'RUN_ERROR':
        this.completeRun(msg.requestId, (pending) =>
          pending.reject({
            ok: false,
            code: msg.code,
            message: msg.message,
            pythonTraceback: msg.pythonTraceback,
          }),
        )
        break
    }
  }

  onStatusChange(cb: (s: EngineStatus) => void): () => void {
    this.statusListeners.add(cb)
    return () => this.statusListeners.delete(cb)
  }
  onProgress(cb: (p: BootProgress) => void): () => void {
    this.progressListeners.add(cb)
    return () => this.progressListeners.delete(cb)
  }
  onReady(cb: (v: EngineVersions) => void): () => void {
    this.readyListeners.add(cb)
    return () => this.readyListeners.delete(cb)
  }

  private setStatus(s: EngineStatus) {
    this.status = s
    this.statusListeners.forEach((cb) => cb(s))
  }
}

export const engine = new EngineClient()
