import { X, Loader2 } from 'lucide-react'
import type { CompareSlot } from '../../store/compareStore'
import { useCompareStore } from '../../store/compareStore'
import { getAlgorithm, groupAlgorithmsByTask } from '../../registry'
import { ParamPanel } from '../../components/ParamPanel'
import { DecisionBoundaryPlot } from '../../viz/DecisionBoundaryPlot'
import { RegressionPlot } from '../../viz/RegressionPlot'

export function CompareColumn({ slot, darkMode }: { slot: CompareSlot; darkMode: boolean }) {
  const task = useCompareStore((s) => s.task)
  const setSlotParams = useCompareStore((s) => s.setSlotParams)
  const setSlotAlgorithm = useCompareStore((s) => s.setSlotAlgorithm)
  const removeSlot = useCompareStore((s) => s.removeSlot)
  const algo = getAlgorithm(slot.algorithmId)
  const options = groupAlgorithmsByTask()[task]

  return (
    <div className="flex w-72 shrink-0 flex-col gap-2 rounded-lg border border-gray-800 bg-gray-900/40 p-3">
      <div className="flex items-center gap-2">
        <select
          value={slot.algorithmId}
          onChange={(e) => setSlotAlgorithm(slot.id, e.target.value)}
          className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        >
          {options.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
        <StatusDot slot={slot} />
        <button
          type="button"
          onClick={() => removeSlot(slot.id)}
          className="text-gray-500 hover:text-red-400"
          aria-label="Прибрати"
        >
          <X size={16} />
        </button>
      </div>

      <div className="h-56 rounded border border-gray-800 bg-gray-950/40 p-1">
        {slot.status === 'running' && (
          <div className="flex h-full items-center justify-center text-blue-300">
            <Loader2 className="animate-spin" size={18} />
          </div>
        )}
        {slot.status === 'error' && (
          <div className="flex h-full items-center justify-center px-2 text-center text-xs text-red-300">
            {slot.error?.message ?? 'Помилка'}
          </div>
        )}
        {slot.result && slot.status !== 'running' && slot.status !== 'error' && (
          <MiniPlot slot={slot} darkMode={darkMode} />
        )}
        {!slot.result && slot.status !== 'running' && slot.status !== 'error' && (
          <div className="flex h-full items-center justify-center text-xs text-gray-500">
            Натисни «Тренувати всі»
          </div>
        )}
      </div>

      {slot.status === 'done' && slot.currentSpecHash !== slot.lastRunSpecHash && (
        <div className="text-[11px] text-yellow-400">Результат застарів — параметри змінено</div>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-xs uppercase tracking-wide text-gray-500">Параметри</summary>
        <div className="mt-2">
          <ParamPanel
            algo={algo}
            values={slot.params}
            onChange={(name, value) => setSlotParams(slot.id, { ...slot.params, [name]: value })}
            onReset={() => setSlotAlgorithm(slot.id, slot.algorithmId)}
          />
        </div>
      </details>
    </div>
  )
}

function StatusDot({ slot }: { slot: CompareSlot }) {
  const map: Record<CompareSlot['status'], string> = {
    idle: 'bg-gray-600',
    dirty: 'bg-yellow-500',
    running: 'bg-blue-500 animate-pulse',
    done: 'bg-green-500',
    error: 'bg-red-500',
    cancelled: 'bg-gray-600',
  }
  return <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${map[slot.status]}`} />
}

function MiniPlot({ slot, darkMode }: { slot: CompareSlot; darkMode: boolean }) {
  const task = useCompareStore((s) => s.task)
  if (!slot.result) return null
  if (task === 'regression') return <RegressionPlot result={slot.result} darkMode={darkMode} />
  if (task === 'classification') return <DecisionBoundaryPlot result={slot.result} darkMode={darkMode} probaView={false} />
  return <div className="flex h-full items-center justify-center text-xs text-gray-500">графік недоступний</div>
}
