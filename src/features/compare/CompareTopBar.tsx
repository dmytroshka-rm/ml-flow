import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useCompareStore } from '../../store/compareStore'
import { getDataset, getDatasetsForTask, groupAlgorithmsByTask } from '../../registry'
import { ParamControl } from '../../components/ParamControl'
import type { ScalerKind } from '../../registry/types'

const SCALERS: { value: ScalerKind; label: string }[] = [
  { value: 'none', label: 'без масштабування' },
  { value: 'standard', label: 'Standard' },
  { value: 'minmax', label: 'MinMax' },
  { value: 'robust', label: 'Robust' },
]

export function CompareTopBar() {
  const task = useCompareStore((s) => s.task)
  const datasetId = useCompareStore((s) => s.datasetId)
  const datasetParams = useCompareStore((s) => s.datasetParams)
  const scaler = useCompareStore((s) => s.preprocessing.scaler)
  const slots = useCompareStore((s) => s.slots)
  const setShared = useCompareStore((s) => s.setShared)
  const setDataset = useCompareStore((s) => s.setDataset)
  const addSlot = useCompareStore((s) => s.addSlot)

  const dataset = getDataset(datasetId)
  const datasets = getDatasetsForTask(task)
  const algos = groupAlgorithmsByTask()[task]
  const [pending, setPending] = useState(algos[0]?.id ?? '')

  return (
    <div className="flex flex-wrap items-end gap-4 rounded-lg border border-gray-800 bg-gray-900/40 p-3">
      <label className="flex flex-col gap-1 text-xs text-gray-400">
        Датасет
        <select
          value={datasetId}
          onChange={(e) => setDataset(e.target.value)}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        >
          {datasets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>

      {(dataset.generator?.params ?? []).slice(0, 3).map((spec) => (
        <div key={spec.name} className="w-40">
          <ParamControl
            spec={spec}
            value={datasetParams[spec.name] ?? spec.default}
            allParams={datasetParams}
            onChange={(v) => setShared({ datasetParams: { ...datasetParams, [spec.name]: Number(v) } })}
          />
        </div>
      ))}

      <label className="flex flex-col gap-1 text-xs text-gray-400">
        Масштабування
        <select
          value={scaler}
          onChange={(e) => setShared({ preprocessing: { scaler: e.target.value as ScalerKind, polynomialDegree: 1 } })}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        >
          {SCALERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <div className="ml-auto flex items-end gap-2">
        <select
          value={pending}
          onChange={(e) => setPending(e.target.value)}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        >
          {algos.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={slots.length >= 4 || !pending}
          onClick={() => addSlot(pending)}
          className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-500 disabled:opacity-40"
        >
          <Plus size={14} /> Додати
        </button>
      </div>
    </div>
  )
}
