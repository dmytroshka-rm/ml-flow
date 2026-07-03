import { describe, it, expect, vi } from 'vitest'
import { EngineClient } from './client'
import type { ToWorker, FromWorker, RunResultTransfer } from './protocol'
import type { ExperimentSpec, AnalysisRequest, AnalysisResult } from '../registry/types'

// Ручний мок-воркер (не auto-emit): тест сам контролює, коли приходить відповідь.
class ManualMockWorker {
  sentMessages: ToWorker[] = []
  terminated = false
  private listener: ((e: { data: FromWorker }) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  set onmessage(fn: (e: { data: FromWorker }) => void) {
    this.listener = fn
  }
  emit(data: FromWorker) {
    this.listener?.({ data })
  }
  postMessage(msg: ToWorker) {
    this.sentMessages.push(msg)
  }
  terminate() {
    this.terminated = true
  }
}

function makeClient() {
  const worker = new ManualMockWorker()
  const client = new EngineClient(() => worker as unknown as Worker)
  return { worker, client }
}

const mockSpec: ExperimentSpec = {
  task: 'classification',
  dataset: { id: 'moons', kind: 'generator', fn: 'make_moons', useAllFeatures: false, randomState: 42 },
  preprocessing: { scaler: 'none', polynomialDegree: 1 },
  split: { testSize: 0.25, randomState: 42, stratify: true },
  algorithm: { id: 'logistic-regression', sklearnClass: 'sklearn.linear_model.LogisticRegression', params: {} },
  extras: ['decision-boundary'],
}

// Воркер шле RunResultTransfer (без runSeq — його присвоює клієнт).
const mockResult: RunResultTransfer = {
  ok: true,
  timingMs: 12,
  metrics: { accuracy: 0.9 },
  warnings: [],
  scene: {
    xTrain: new Float64Array([0]),
    yTrainCoord: new Float64Array([0]),
    xTest: new Float64Array([1]),
    yTestCoord: new Float64Array([1]),
    labelsTrain: new Int32Array([0]),
    labelsTest: new Int32Array([1]),
    predTest: new Int32Array([1]),
    featureNames: ['x0', 'x1'],
  },
  sceneMeta: { labelsTrainDType: 'int32', labelsSemantic: 'class' },
  extras: {},
}

const READY: FromWorker = {
  type: 'READY',
  versions: { pyodide: '0.27.5', sklearn: '1.6.1' },
}

describe('EngineClient', () => {
  it('idle → booting → ready on BOOT→READY', () => {
    const { worker, client } = makeClient()
    void client.warmup()
    expect(client.status).toBe('booting')
    worker.emit(READY)
    expect(client.status).toBe('ready')
  })

  it('warmup postMessage-ить BOOT', () => {
    const { worker, client } = makeClient()
    void client.warmup()
    expect(worker.sentMessages[0]).toEqual({ type: 'BOOT' })
  })

  it('run() резолвиться на RESULT з тим самим requestId', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const promise = client.run(mockSpec)
    worker.emit({ type: 'RESULT', requestId: 1, result: mockResult })
    const resolved = await promise
    expect(resolved).toMatchObject({ metrics: { accuracy: 0.9 } })
    expect(resolved.runSeq).toBe(1) // клієнт присвоїв монотонний runSeq
    expect(client.status).toBe('ready')
  })

  it('стале RESULT (run1 після того як run2 у черзі) звільняє слот і стартує run2', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)

    const p1 = client.run(mockSpec) // requestId=1, стартує одразу
    const p2 = client.run(mockSpec) // requestId=2, у чергу; p1 rejected('cancelled')
    await expect(p1).rejects.toMatchObject({ message: 'cancelled' })

    worker.emit({ type: 'RESULT', requestId: 1, result: mockResult })
    expect(client.status).toBe('running') // run2 стартував

    worker.emit({ type: 'RESULT', requestId: 2, result: mockResult })
    await expect(p2).resolves.toMatchObject({ metrics: { accuracy: 0.9 } })
    expect(client.status).toBe('ready')
  })

  it('run() rejects на RUN_ERROR з code і pythonTraceback', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const promise = client.run(mockSpec)
    worker.emit({
      type: 'RUN_ERROR',
      requestId: 1,
      code: 'validation-error',
      message: 'err',
      pythonTraceback: 'tb',
    })
    await expect(promise).rejects.toMatchObject({
      ok: false,
      code: 'validation-error',
      pythonTraceback: 'tb',
    })
  })

  it('manual cancel → reject code=cancelled + рестарт воркера', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const p = client.run(mockSpec)
    client.cancel()
    await expect(p).rejects.toMatchObject({ code: 'cancelled' })
    // hardRestart → terminate + warmup (warmup виставляє 'booting' поверх 'restarting').
    expect(worker.terminated).toBe(true)
    expect(client.status).toBe('booting')
  })

  it('timeout (fake timers) → reject code=timeout + новий воркер', async () => {
    vi.useFakeTimers()
    try {
      let created = 0
      const client = new EngineClient(() => {
        created++
        return new ManualMockWorker() as unknown as Worker
      })
      void client.warmup()
      // Перший воркер: емітимо READY вручну неможливо (він усередині), тому просто
      // ганяємо run після ready через прямий handleMessage складно — використаємо публічний потік.
      // Простіший шлях: warmup створив worker#1; зімітуємо READY через його onmessage.
      const w1 = (client as unknown as { worker: ManualMockWorker }).worker
      w1.emit(READY)
      const p = client.run(mockSpec)
      p.catch(() => {})
      vi.advanceTimersByTime(60_000)
      await expect(p).rejects.toMatchObject({ code: 'timeout' })
      expect(client.status).toBe('booting') // рестарт → warmup виставляє 'booting'
      expect(created).toBe(2) // worker#1 термінований, worker#2 створений на рестарт
    } finally {
      vi.useRealTimers()
    }
  })

  it('пізній RESULT після cancel ігнорується', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const p = client.run(mockSpec)
    p.catch(() => {})
    client.cancel()
    // Старий воркер (вже термінований у проді) шле RESULT — має бути проігноровано.
    worker.emit({ type: 'RESULT', requestId: 1, result: mockResult })
    await expect(p).rejects.toMatchObject({ code: 'cancelled' })
  })

  it('BOOT_ERROR → status failed', async () => {
    const { worker, client } = makeClient()
    const warmup = client.warmup()
    warmup.catch(() => {}) // warmup-промис reject-иться — перехоплюємо, щоб не було unhandled
    worker.emit({ type: 'BOOT_ERROR', message: 'network error' })
    expect(client.status).toBe('failed')
    await expect(warmup).rejects.toThrow('network error')
  })

  // ─── Ф4: канал ANALYZE ────────────────────────────────────────────────
  const mockAnalysis: AnalysisRequest = {
    kind: 'validation-curve',
    scoring: 'accuracy',
    cv: { folds: 5 },
    sweep: { param: 'C', values: [0.1, 1, 10], valueKind: 'number' },
  }
  const mockAnalysisResult: AnalysisResult = {
    kind: 'validation-curve',
    param: 'C',
    values: [0.1, 1, 10],
    scoring: 'accuracy',
    trainMean: [0.8, 0.9, 0.95],
    trainStd: [0.01, 0.01, 0.01],
    testMean: [0.79, 0.88, 0.85],
    testStd: [0.02, 0.02, 0.03],
  }

  it('analyze() шле ANALYZE і резолвиться на ANALYSIS_RESULT', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const p = client.analyze(mockSpec, mockAnalysis)
    const sent = worker.sentMessages.find((m) => m.type === 'ANALYZE')
    expect(sent).toMatchObject({ type: 'ANALYZE', requestId: 1, analysis: { kind: 'validation-curve' } })
    worker.emit({ type: 'ANALYSIS_RESULT', requestId: 1, result: mockAnalysisResult })
    await expect(p).resolves.toMatchObject({ kind: 'validation-curve', testMean: [0.79, 0.88, 0.85] })
    expect(client.status).toBe('ready')
  })

  it('PROGRESS викликає onProgress з done/total/pct', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const seen: { pct: number; done?: number; total?: number }[] = []
    const p = client.analyze(mockSpec, mockAnalysis, (pr) => seen.push(pr))
    worker.emit({ type: 'PROGRESS', requestId: 1, pct: 33, done: 1, total: 3, note: '1 з 3' })
    worker.emit({ type: 'PROGRESS', requestId: 1, pct: 67, done: 2, total: 3, note: '2 з 3' })
    worker.emit({ type: 'ANALYSIS_RESULT', requestId: 1, result: mockAnalysisResult })
    await p
    expect(seen).toEqual([
      { pct: 33, done: 1, total: 3, note: '1 з 3' },
      { pct: 67, done: 2, total: 3, note: '2 з 3' },
    ])
  })

  it('latest-wins між run() і analyze(): новіший analyze витісняє run', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const pRun = client.run(mockSpec) // requestId=1, стартує
    const pAnalyze = client.analyze(mockSpec, mockAnalysis) // requestId=2, у чергу; run rejected
    await expect(pRun).rejects.toMatchObject({ code: 'cancelled' })
    worker.emit({ type: 'RESULT', requestId: 1, result: mockResult }) // стале — звільняє слот
    const analyzeSent = worker.sentMessages.some((m) => m.type === 'ANALYZE')
    expect(analyzeSent).toBe(true) // analyze стартував
    worker.emit({ type: 'ANALYSIS_RESULT', requestId: 2, result: mockAnalysisResult })
    await expect(pAnalyze).resolves.toMatchObject({ kind: 'validation-curve' })
  })

  it('стале ANALYSIS_RESULT після cancel ігнорується', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    const p = client.analyze(mockSpec, mockAnalysis)
    p.catch(() => {})
    client.cancel()
    worker.emit({ type: 'ANALYSIS_RESULT', requestId: 1, result: mockAnalysisResult })
    await expect(p).rejects.toMatchObject({ code: 'cancelled' })
  })

  // ─── Ф5: CSV register-once ────────────────────────────────────────────
  const csvPayload = {
    token: 'csv:1',
    xBuffer: new Float64Array([1, 2, 3, 4]).buffer,
    nRows: 2,
    nFeatures: 2,
    yBuffer: new Int32Array([0, 1]).buffer,
    yDtype: 'int32' as const,
    task: 'classification' as const,
    featureNames: ['a', 'b'],
    targetName: 'y',
  }

  it('registerCsv шле REGISTER_CSV (копією, без detach); канонічний буфер живий', () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    client.registerCsv(csvPayload)
    const reg = worker.sentMessages.find((m) => m.type === 'REGISTER_CSV')
    expect(reg).toBeTruthy()
    // Не transfer → канонічний буфер НЕ detach-нувся (byteLength лишився).
    expect(csvPayload.xBuffer.byteLength).toBe(32)
  })

  it('ре-реєстрація CSV після рестарту (hardRestart → READY нового воркера)', () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)
    client.registerCsv(csvPayload)
    const before = worker.sentMessages.filter((m) => m.type === 'REGISTER_CSV').length
    client.cancel() // hardRestart: workerKnownTokens очищено, новий warmup
    worker.emit(READY) // новий воркер готовий → re-register
    const after = worker.sentMessages.filter((m) => m.type === 'REGISTER_CSV').length
    expect(after).toBeGreaterThan(before)
  })

  it('швидка серія run(): у воркер іде лише перший TRAIN, решта витісняються', async () => {
    const { worker, client } = makeClient()
    void client.warmup()
    worker.emit(READY)

    const promises = [client.run(mockSpec), client.run(mockSpec), client.run(mockSpec)]
    // Перехопимо reject-и витіснених, щоб не було unhandled rejection.
    promises.slice(0, 2).forEach((p) => p.catch(() => {}))

    const trainCount = worker.sentMessages.filter((m) => m.type === 'TRAIN').length
    expect(trainCount).toBe(1) // тільки перший стартував; черга не накопичується

    worker.emit({ type: 'RESULT', requestId: 1, result: mockResult })
    // run1 звільнив слот → стартує останній (requestId=3)
    const trainCountAfter = worker.sentMessages.filter((m) => m.type === 'TRAIN').length
    expect(trainCountAfter).toBe(2)
    worker.emit({ type: 'RESULT', requestId: 3, result: mockResult })
    await expect(promises[2]).resolves.toMatchObject({ metrics: { accuracy: 0.9 } })
  })
})
