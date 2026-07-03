import { useCallback, useEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { engine } from '../../engine/client'
import { getAlgorithm, getDataset } from '../../registry'
import { usePlaygroundStore } from '../../store/playgroundStore'
import type { PlaygroundStateCore } from '../../store/playgroundStore'
import { useAnalysisStore, type AnalysisEntry } from '../../store/analysisStore'
import { useEngineStore } from '../../store/engineStore'
import { buildSpec } from './buildSpec'
import {
  analysisAutoAllowed,
  analysisCacheKey,
  buildCurveRequest,
  buildElbowRequest,
  type CurveKind,
} from '../../lib/buildAnalysis'
import type { AnalysisRequest } from '../../registry/types'

const IDLE: AnalysisEntry = { status: 'idle' }

// Реактивний зріз core-полів, від яких залежить крива (шалов-порівняння).
function useCore(): PlaygroundStateCore {
  return usePlaygroundStore(
    useShallow((s) => ({
      algorithmId: s.algorithmId,
      datasetId: s.datasetId,
      datasetParams: s.datasetParams,
      datasetRandomState: s.datasetRandomState,
      params: s.params,
      preprocessing: s.preprocessing,
      split: s.split,
      featureX: s.featureX,
      featureY: s.featureY,
      useAllFeatures: s.useAllFeatures,
      activeVizTab: s.activeVizTab,
      probaView: s.probaView,
    })),
  )
}

interface AnalysisHandle {
  entry: AnalysisEntry
  autoAllowed: boolean
  recompute: () => void
  req: AnalysisRequest | null
}

function useRunAnalysis(
  core: PlaygroundStateCore,
  req: AnalysisRequest | null,
): AnalysisHandle {
  const algo = getAlgorithm(core.algorithmId)
  const dataset = getDataset(core.datasetId)
  const ready = useEngineStore((s) => s.status === 'ready' || s.status === 'running')

  const key = req ? analysisCacheKey(core, algo, req) : ''
  const entry = useAnalysisStore((s) => (key ? s.getEntry(key) : IDLE))
  const setRunning = useAnalysisStore((s) => s.setRunning)
  const putResult = useAnalysisStore((s) => s.putResult)
  const setError = useAnalysisStore((s) => s.setError)

  const nSamples = Number(core.datasetParams.n_samples ?? 300)
  const autoAllowed = req ? analysisAutoAllowed(algo, nSamples, req) : false

  // req/algo/dataset — через ref, щоб dispatch був стабільний по key (без churn).
  const reqRef = useRef(req)
  reqRef.current = req
  const token = useRef(0)

  const dispatch = useCallback(() => {
    const r = reqRef.current
    if (!r || !key) return
    const t = ++token.current
    setRunning(key)
    const spec = buildSpec(usePlaygroundStore.getState(), algo, dataset)
    engine
      .analyze(spec, r, (p) => {
        if (t === token.current) setRunning(key, p)
      })
      .then((result) => {
        if (t === token.current) putResult(key, result)
      })
      .catch((err: unknown) => {
        const e = err as { code?: string } | null
        if (t === token.current && e?.code !== 'cancelled') {
          setError(key, err as AnalysisEntry['error'] & object)
        }
      })
  }, [key, algo, dataset, setRunning, putResult, setError])

  // Авто-обчислення: лише коли ще не рахували (idle) і в межах budget.
  useEffect(() => {
    if (ready && autoAllowed && key && useAnalysisStore.getState().getEntry(key).status === 'idle') {
      dispatch()
    }
  }, [ready, autoAllowed, key, dispatch])

  return { entry, autoAllowed, recompute: dispatch, req }
}

export function useCurves(kind: CurveKind, param?: string): AnalysisHandle {
  const core = useCore()
  const algo = getAlgorithm(core.algorithmId)
  const req = buildCurveRequest(core, algo, kind, param)
  return useRunAnalysis(core, req)
}

export function useElbow(): AnalysisHandle {
  const core = useCore()
  const algo = getAlgorithm(core.algorithmId)
  const req = buildElbowRequest(core, algo)
  return useRunAnalysis(core, req)
}
