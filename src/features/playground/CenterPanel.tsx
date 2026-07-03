import { Loader2 } from 'lucide-react'
import type { RunResult, RunError, TaskType } from '../../registry/types'
import { VizTabs } from '../../viz/VizTabs'
import { PresetBar } from './PresetBar'

interface Props {
  algoId: string
  task: TaskType
  result: RunResult | null
  error: RunError | null
  ready: boolean
  isRunning: boolean
  darkMode: boolean
  probaView: boolean
  activeVizTab: string
  algoParamNames: string[]
  onTab: (t: string) => void
  onProba: (v: boolean) => void
  onShowMetricDoc: (key: string) => void
  onOpenValidationCurve: () => void
}

export function CenterPanel({
  algoId,
  task,
  result,
  error,
  ready,
  isRunning,
  darkMode,
  probaView,
  activeVizTab,
  algoParamNames,
  onTab,
  onProba,
  onShowMetricDoc,
  onOpenValidationCurve,
}: Props) {
  return (
    <section className="flex min-h-0 flex-col gap-3">
      <PresetBar algoId={algoId} />

      <div className="relative min-h-0 flex-1 rounded-lg border border-gray-800 bg-gray-900/40 p-2">
        {result ? (
          <VizTabs
            task={task}
            result={result}
            darkMode={darkMode}
            probaView={probaView}
            activeTab={activeVizTab}
            algoParamNames={algoParamNames}
            onTabChange={onTab}
            onToggleProba={onProba}
            onShowMetricDoc={onShowMetricDoc}
            onOpenValidationCurve={onOpenValidationCurve}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-500">
            {ready ? 'Налаштуй параметри — результат з’явиться автоматично' : 'Завантаження движка…'}
          </div>
        )}
        {isRunning && (
          <div className="absolute right-3 top-3 flex items-center gap-2 rounded bg-gray-950/70 px-2 py-1 text-xs text-blue-300">
            <Loader2 size={14} className="animate-spin" /> тренування…
          </div>
        )}
      </div>

      {result?.warnings && result.warnings.length > 0 && (
        <div className="rounded-lg border border-yellow-700/50 bg-yellow-900/20 px-3 py-2 text-sm text-yellow-300">
          {result.warnings.map((w, i) => (
            <div key={i}>⚠ {w}</div>
          ))}
        </div>
      )}

      {error && <ErrorCard error={error} />}
    </section>
  )
}

function ErrorCard({ error }: { error: RunError }) {
  if (error.code === 'timeout') {
    return (
      <div className="rounded-lg border border-red-700/50 bg-red-900/20 px-3 py-2 text-sm text-red-300">
        Тренування тривало надто довго і було зупинено. Зменш кількість точок або складність
        моделі й спробуй ще раз.
      </div>
    )
  }
  if (error.code === 'validation-error') {
    return (
      <div className="rounded-lg border border-orange-700/50 bg-orange-900/20 px-3 py-2 text-sm text-orange-300">
        {error.message}
      </div>
    )
  }
  // python-error (та резервні коди)
  return (
    <div className="rounded-lg border border-red-700/50 bg-red-900/20 px-3 py-2 text-sm text-red-300">
      <div>Помилка обчислення: {error.message}</div>
      {error.pythonTraceback && (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs text-red-400">Технічні деталі</summary>
          <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap text-[11px] text-red-300/80">
            {error.pythonTraceback}
          </pre>
        </details>
      )}
    </div>
  )
}
