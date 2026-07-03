import { Loader2 } from 'lucide-react'
import { usePlaygroundStore, type CurveKind } from '../../store/playgroundStore'
import { getAlgorithm } from '../../registry'
import { sweepableParams } from '../../lib/buildAnalysis'
import { useCurves } from './useCurves'
import { ValidationCurvePlot } from '../../viz/ValidationCurvePlot'
import { LearningCurvePlot } from '../../viz/LearningCurvePlot'
import { CvScoresPlot } from '../../viz/CvScoresPlot'
import type { AnalysisEntry } from '../../store/analysisStore'

const KIND_LABELS: { id: CurveKind; label: string }[] = [
  { id: 'validation-curve', label: 'Валідаційна' },
  { id: 'learning-curve', label: 'Навчальна' },
  { id: 'cv-scores', label: 'Крос-валідація' },
]

const BTN =
  'rounded px-2.5 py-1 text-xs transition-colors data-[on=true]:bg-blue-600 data-[on=true]:text-white bg-gray-800 text-gray-300 hover:bg-gray-700 disabled:opacity-40 disabled:hover:bg-gray-800'

export function CurvesPanel({ darkMode }: { darkMode: boolean }) {
  const algorithmId = usePlaygroundStore((s) => s.algorithmId)
  const params = usePlaygroundStore((s) => s.params)
  const activeCurveKind = usePlaygroundStore((s) => s.activeCurveKind)
  const activeSweepParam = usePlaygroundStore((s) => s.activeSweepParam)
  const setActiveCurveKind = usePlaygroundStore((s) => s.setActiveCurveKind)
  const setActiveSweepParam = usePlaygroundStore((s) => s.setActiveSweepParam)

  const algo = getAlgorithm(algorithmId)
  const sweepable = sweepableParams(algo)
  const hasSweep = sweepable.length > 0

  // Empty state: валідаційна недоступна без свіп-параметрів → фолбек на навчальну.
  const kind: CurveKind =
    activeCurveKind === 'validation-curve' && !hasSweep ? 'learning-curve' : activeCurveKind

  const paramSpec =
    sweepable.find((p) => p.name === activeSweepParam) ?? sweepable[0]
  const param = paramSpec?.name

  const { entry, autoAllowed, recompute, req } = useCurves(kind, param)

  // Поточне значення для вертикальної лінії (validation): guard finite + log>0.
  const curVal = param ? Number(params[param]) : NaN
  const isLog = paramSpec?.kind === 'number' && paramSpec.logScale === true
  const values = req && 'sweep' in req ? req.sweep.values : []
  const inRange =
    values.length > 0 && curVal >= values[0]! && curVal <= values[values.length - 1]!
  const lineOk =
    Number.isFinite(curVal) && (!isLog || curVal > 0) && inRange
  const currentValue = lineOk ? curVal : null

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {KIND_LABELS.map((k) => {
          const disabled = k.id === 'validation-curve' && !hasSweep
          return (
            <button
              key={k.id}
              type="button"
              className={BTN}
              data-on={activeCurveKind === k.id}
              disabled={disabled}
              title={disabled ? 'Немає числових параметрів для свіпу' : undefined}
              onClick={() => setActiveCurveKind(k.id)}
            >
              {k.label}
            </button>
          )
        })}

        {kind === 'validation-curve' && hasSweep && (
          <select
            className="ml-2 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-200"
            value={param}
            onChange={(e) => setActiveSweepParam(e.target.value)}
          >
            {sweepable.map((p) => (
              <option key={p.name} value={p.name}>
                {p.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {kind === 'validation-curve' && !lineOk && Number.isFinite(curVal) && !inRange && (
        <div className="text-xs text-gray-500">Поточне значення параметра поза діапазоном кривої.</div>
      )}

      <div className="relative min-h-0 flex-1">
        <CurveBody
          entry={entry}
          kind={kind}
          autoAllowed={autoAllowed}
          onRun={recompute}
          currentValue={currentValue}
          isLog={isLog}
          darkMode={darkMode}
        />
      </div>
    </div>
  )
}

function CurveBody({
  entry,
  kind,
  autoAllowed,
  onRun,
  currentValue,
  isLog,
  darkMode,
}: {
  entry: AnalysisEntry
  kind: CurveKind
  autoAllowed: boolean
  onRun: () => void
  currentValue: number | null
  isLog: boolean
  darkMode: boolean
}) {
  if (entry.status === 'running') {
    const p = entry.progress
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-blue-300">
        <Loader2 className="animate-spin" size={20} />
        {p?.total ? `Обчислення: ${p.done} з ${p.total}` : 'Обчислення кривої…'}
      </div>
    )
  }
  if (entry.status === 'error') {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-sm text-red-300">
        {entry.error?.message ?? 'Помилка обчислення кривої'}
      </div>
    )
  }
  if (entry.status === 'success' && entry.result) {
    const r = entry.result
    if (r.kind === 'validation-curve') {
      return <ValidationCurvePlot result={r} currentValue={currentValue} logScale={isLog} darkMode={darkMode} />
    }
    if (r.kind === 'learning-curve') return <LearningCurvePlot result={r} darkMode={darkMode} />
    if (r.kind === 'cv-scores') return <CvScoresPlot result={r} darkMode={darkMode} />
  }
  // idle: або чекаємо авто, або (над budget/slow) — ручний запуск.
  if (!autoAllowed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-sm text-gray-400">
        <p>Обчислення кривої важке для цієї конфігурації.</p>
        <button
          type="button"
          onClick={onRun}
          className="rounded bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-500"
        >
          Порахувати криву
        </button>
      </div>
    )
  }
  return (
    <div className="flex h-full items-center justify-center text-sm text-gray-500">
      {kind === 'cv-scores' ? 'Готуємо крос-валідацію…' : 'Готуємо криву…'}
    </div>
  )
}
