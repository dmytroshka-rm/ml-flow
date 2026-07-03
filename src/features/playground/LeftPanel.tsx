import * as Collapsible from '@radix-ui/react-collapsible'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Play, Loader2, Square, GitCompare } from 'lucide-react'
import type { AlgorithmSpec } from '../../registry/types'
import { usePlaygroundStore } from '../../store/playgroundStore'
import type { PlaygroundStateCore } from '../../store/playgroundStore'
import { useCompareStore } from '../../store/compareStore'
import { ParamPanel } from '../../components/ParamPanel'
import { DatasetPanel } from './panels/DatasetPanel'
import { PreprocessingPanel } from './panels/PreprocessingPanel'

function coreSnapshot(): PlaygroundStateCore {
  const s = usePlaygroundStore.getState()
  return {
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
  }
}

interface Props {
  algo: AlgorithmSpec
  ready: boolean
  isRunning: boolean
  onTrain: () => void
  onCancel: () => void
  onShowParamDoc: (name: string) => void
}

export function LeftPanel({ algo, ready, isRunning, onTrain, onCancel, onShowParamDoc }: Props) {
  const params = usePlaygroundStore((s) => s.params)
  const autoTrain = usePlaygroundStore((s) => s.autoTrain)
  const setParam = usePlaygroundStore((s) => s.setParam)
  const resetParams = usePlaygroundStore((s) => s.resetParams)
  const setAutoTrain = usePlaygroundStore((s) => s.setAutoTrain)
  const seedCompare = useCompareStore((s) => s.seedFromPlayground)
  const navigate = useNavigate()
  // Порівняння лише для supervised (у порівнянні — межі/криві scatter). Unsupervised — приховуємо.
  const canCompare = algo.task === 'classification' || algo.task === 'regression'

  return (
    <aside className="flex flex-col gap-3 overflow-y-auto rounded-lg border border-gray-800 bg-gray-900/40 p-3">
      <Section title="Дані" defaultOpen>
        <DatasetPanel algo={algo} />
      </Section>
      <Section title="Передобробка">
        <PreprocessingPanel />
      </Section>
      <Section title={`Параметри · ${algo.title}`} defaultOpen>
        <ParamPanel
          algo={algo}
          values={params}
          onChange={setParam}
          onReset={resetParams}
          onShowDoc={onShowParamDoc}
        />
      </Section>

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {isRunning ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
          >
            <Square size={14} /> Скасувати
          </button>
        ) : (
          <button
            type="button"
            disabled={!ready}
            onClick={onTrain}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {ready ? <Play size={16} /> : <Loader2 size={16} className="animate-spin" />}
            Тренувати
          </button>
        )}
        <label className="flex items-center gap-2 text-sm text-gray-400">
          <input
            type="checkbox"
            checked={autoTrain}
            onChange={(e) => setAutoTrain(e.target.checked)}
          />
          Авто-тренування
        </label>
        {canCompare && (
          <button
            type="button"
            onClick={() => {
              seedCompare(coreSnapshot())
              navigate('/compare')
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-gray-700 px-4 py-1.5 text-xs text-gray-300 hover:border-blue-600 hover:text-gray-100"
          >
            <GitCompare size={13} /> + Порівняти
          </button>
        )}
      </div>
    </aside>
  )
}

function Section({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="border-b border-gray-800 pb-3">
      <Collapsible.Trigger className="flex w-full items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-gray-300">
        <ChevronRight
          size={14}
          className={open ? 'rotate-90 transition-transform' : 'transition-transform'}
        />
        {title}
      </Collapsible.Trigger>
      <Collapsible.Content className="mt-3">{children}</Collapsible.Content>
    </Collapsible.Root>
  )
}
