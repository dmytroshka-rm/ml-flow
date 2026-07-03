import { useCallback, useEffect, useMemo, useRef } from 'react'
import { engine } from '../../engine/client'
import { getAlgorithm, getDataset } from '../../registry'
import { useEngineStore } from '../../store/engineStore'
import { usePlaygroundStore } from '../../store/playgroundStore'
import type { PlaygroundStateCore } from '../../store/playgroundStore'
import { useHistoryStore } from '../../store/historyStore'
import { useCsvStore } from '../../store/csvStore'
import { encodeState } from '../../lib/urlState'
import { buildSpec } from './buildSpec'
import { debounce } from '../../lib/debounce'
import type { RunError, RunResult, TaskType } from '../../registry/types'

// Головна метрика за задачею (для рядка історії).
function primaryMetric(task: TaskType, metrics: Record<string, number>): { key: string; value: number } {
  const order: Record<TaskType, string[]> = {
    classification: ['accuracy', 'f1_macro'],
    regression: ['r2'],
    clustering: ['silhouette', 'ari'],
    'dim-reduction': ['explained_variance', 'trustworthiness'],
  }
  for (const k of order[task]) if (k in metrics) return { key: k, value: metrics[k]! }
  const first = Object.entries(metrics)[0]
  return first ? { key: first[0], value: first[1] } : { key: '—', value: 0 }
}

function scalarMetrics(metrics: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(metrics)) if (Number.isFinite(v)) out[k] = v
  return out
}

function isRunError(e: unknown): e is RunError {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e
}

// Родина активної вкладки (L2): analysis-таби ведуть криві, scene-таби — сцену.
// Один потік авто-обчислення → scene і analyze ніколи не dispatch-яться в одному тіку.
const ANALYSIS_TABS = new Set(['curves', 'elbow'])
function tabFamily(tab: string): 'scene' | 'analysis' {
  return ANALYSIS_TABS.has(tab) ? 'analysis' : 'scene'
}

export function usePlayground() {
  const algorithmId = usePlaygroundStore((s) => s.algorithmId)
  const datasetId = usePlaygroundStore((s) => s.datasetId)
  const algo = getAlgorithm(algorithmId)
  const dataset = getDataset(datasetId)
  const status = useEngineStore((s) => s.status)

  // Другий шар latest-wins поверх EngineClient: захист від setResult застарілим результатом.
  const latestToken = useRef(0)

  const setResult = usePlaygroundStore((s) => s.setResult)
  const setError = usePlaygroundStore((s) => s.setError)

  // Журнал історії: пишемо на кожен успішний ран; дедуп за станом (qs) у сторі колапсує
  // ідентичні повтори (авто-ретрен того самого стану) — тож флуду нема без крихкого дебаунсу.
  const journal = useCallback(
    () => {
        const st = usePlaygroundStore.getState()
        const res: RunResult | null = st.lastResult
        if (!res) return
        const core: PlaygroundStateCore = {
          algorithmId: st.algorithmId,
          datasetId: st.datasetId,
          datasetParams: st.datasetParams,
          datasetRandomState: st.datasetRandomState,
          params: st.params,
          preprocessing: st.preprocessing,
          split: st.split,
          featureX: st.featureX,
          featureY: st.featureY,
          useAllFeatures: st.useAllFeatures,
          activeVizTab: st.activeVizTab,
          probaView: st.probaView,
        }
        const pm = primaryMetric(algo.task, res.metrics)
        const csvFingerprint =
          dataset.kind === 'csv'
            ? useCsvStore.getState().datasets.find((d) => d.id === st.datasetId)?.fingerprint
            : undefined
        useHistoryStore.getState().record({
          algorithmId: st.algorithmId,
          algorithmName: algo.title,
          datasetId: st.datasetId,
          datasetName: dataset.title,
          datasetKind: dataset.kind,
          csvFingerprint,
          qs: encodeState(core),
          metrics: scalarMetrics(res.metrics),
          primaryMetricKey: pm.key,
          primaryMetricValue: pm.value,
        })
    },
    [algo, dataset],
  )

  const run = useCallback(async () => {
    const token = ++latestToken.current
    try {
      const spec = buildSpec(usePlaygroundStore.getState(), algo, dataset)
      const result = await engine.run(spec)
      if (token === latestToken.current) {
        setResult(result)
        journal()
      }
    } catch (err: unknown) {
      if (!isRunError(err)) {
        if (token === latestToken.current)
          setError({ ok: false, code: 'python-error', message: String(err) })
        return
      }
      // Скасовані рани — не показуємо як помилку.
      if (token === latestToken.current && err.code !== 'cancelled') setError(err)
    }
  }, [algo, dataset, setResult, setError, journal])

  const debouncedRun = useMemo(() => debounce(run, 400), [run])

  const isRunning = status === 'running'

  // Реактивні поля, від яких залежить результат — тригери авто-тренування.
  const params = usePlaygroundStore((s) => s.params)
  const datasetParams = usePlaygroundStore((s) => s.datasetParams)
  const preprocessing = usePlaygroundStore((s) => s.preprocessing)
  const split = usePlaygroundStore((s) => s.split)
  const featureX = usePlaygroundStore((s) => s.featureX)
  const featureY = usePlaygroundStore((s) => s.featureY)
  const useAllFeatures = usePlaygroundStore((s) => s.useAllFeatures)
  const datasetRandomState = usePlaygroundStore((s) => s.datasetRandomState)
  const autoTrain = usePlaygroundStore((s) => s.autoTrain)
  const activeVizTab = usePlaygroundStore((s) => s.activeVizTab)

  // Гейт авто-ретрену (#13): fast завжди; medium лише при ≤1500 точок; slow — ніколи.
  const nSamples = Number(datasetParams.n_samples ?? 300)
  const autoAllowed =
    algo.cost === 'fast' || (algo.cost === 'medium' && nSamples <= 1500)

  // Авто-обчислення сцени лише на scene-табах (L2). На analysis-табах криву веде useCurves.
  // activeVizTab у залежностях: повернення на scene-таб → дорахунок сцени.
  useEffect(() => {
    if (autoTrain && autoAllowed && status === 'ready' && tabFamily(activeVizTab) === 'scene') {
      debouncedRun()
    }
    return () => debouncedRun.cancel()
  }, [
    autoTrain,
    autoAllowed,
    status,
    activeVizTab,
    params,
    datasetParams,
    preprocessing,
    split,
    featureX,
    featureY,
    useAllFeatures,
    datasetRandomState,
    datasetId,
    debouncedRun,
  ])

  return {
    run,
    cancel: () => engine.cancel(),
    isRunning,
    algo,
    dataset,
    lastResult: usePlaygroundStore((s) => s.lastResult),
    lastError: usePlaygroundStore((s) => s.lastError),
  }
}
