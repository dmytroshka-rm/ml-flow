import { lazy, Suspense, useMemo, useState } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { RunResult } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: RunResult
  darkMode: boolean
}

type SubTab = 'roc' | 'pr'

export function RocPrPlot({ result, darkMode }: Props) {
  const [tab, setTab] = useState<SubTab>('roc')
  const { rocCurve, prCurve } = result.extras

  const data = useMemo<Data[]>(() => {
    if (tab === 'roc' && rocCurve) {
      return [
        {
          type: 'scatter',
          mode: 'lines',
          x: Array.from(rocCurve.fpr),
          y: Array.from(rocCurve.tpr),
          line: { color: '#88CCEE', width: 2 },
          name: `ROC (AUC=${rocCurve.auc.toFixed(3)})`,
          fill: 'tozeroy',
          fillcolor: 'rgba(136,204,238,0.1)',
        },
        {
          type: 'scatter',
          mode: 'lines',
          x: [0, 1],
          y: [0, 1],
          line: { color: '#888', width: 1, dash: 'dash' },
          name: 'Випадково',
          hoverinfo: 'skip',
        },
      ]
    }
    if (tab === 'pr' && prCurve) {
      return [
        {
          type: 'scatter',
          mode: 'lines',
          x: Array.from(prCurve.recall),
          y: Array.from(prCurve.precision),
          line: { color: '#CC6677', width: 2 },
          name: 'Precision–Recall',
          fill: 'tozeroy',
          fillcolor: 'rgba(204,102,119,0.1)',
        },
      ]
    }
    return []
  }, [tab, rocCurve, prCurve])

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      xaxis: {
        title: { text: tab === 'roc' ? 'FPR (хибно-позитивні)' : 'Recall' },
        range: [0, 1],
      },
      yaxis: {
        title: { text: tab === 'roc' ? 'TPR (істинно-позитивні)' : 'Precision' },
        range: [0, 1.02],
      },
    }),
    [darkMode, tab],
  )

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex gap-2">
        <SubTabButton active={tab === 'roc'} onClick={() => setTab('roc')}>
          ROC
        </SubTabButton>
        <SubTabButton active={tab === 'pr'} onClick={() => setTab('pr')}>
          Precision–Recall
        </SubTabButton>
      </div>
      <div className="min-h-0 flex-1">
        <Suspense
          fallback={<div className="h-full w-full animate-pulse rounded bg-gray-800" />}
        >
          <Plot
            data={data}
            layout={layout}
            config={plotlyConfig()}
            useResizeHandler
            style={{ width: '100%', height: '100%' }}
          />
        </Suspense>
      </div>
    </div>
  )
}

function SubTabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-3 py-1 text-xs ${
        active ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
      }`}
    >
      {children}
    </button>
  )
}
