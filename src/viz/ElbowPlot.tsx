import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { ElbowResult } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'
import { TRAIN_COLOR, TEST_COLOR } from './curveShared'

const Plot = lazy(() => import('./LazyPlot'))

export function ElbowPlot({
  result,
  darkMode,
}: {
  result: ElbowResult
  darkMode: boolean
}) {
  const traces = useMemo<Data[]>(
    () => [
      {
        type: 'scatter',
        mode: 'lines+markers',
        x: result.values,
        y: result.wcss,
        line: { color: TRAIN_COLOR, width: 2 },
        marker: { size: 6 },
        name: 'WCSS',
        connectgaps: false,
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        x: result.values,
        y: result.silhouette,
        line: { color: TEST_COLOR, width: 2 },
        marker: { size: 6 },
        yaxis: 'y2',
        name: 'Silhouette',
        connectgaps: false,
      },
    ],
    [result],
  )

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      xaxis: { title: { text: 'Кількість кластерів (k)' }, dtick: 1 },
      yaxis: { title: { text: 'WCSS (сума квадратів у кластерах) ↓' }, rangemode: 'tozero' },
      yaxis2: {
        title: { text: 'Silhouette ↑' },
        overlaying: 'y',
        side: 'right',
        showgrid: false,
      },
    }),
    [darkMode],
  )

  return (
    <div className="relative h-full w-full">
      <Suspense fallback={<div className="h-full w-full animate-pulse rounded bg-gray-800" />}>
        <Plot
          data={traces}
          layout={layout}
          config={plotlyConfig()}
          useResizeHandler
          style={{ width: '100%', height: '100%' }}
        />
      </Suspense>
    </div>
  )
}
