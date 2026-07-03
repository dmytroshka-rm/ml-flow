import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { ExplainedVariance } from '../registry/types'
import { plotlyLayout, plotlyConfig, CLASS_COLORS } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  data: ExplainedVariance
  darkMode: boolean
}

export function ExplainedVariancePlot({ data, darkMode }: Props) {
  const labels = useMemo(() => data.ratios.map((_, i) => `PC${i + 1}`), [data])

  const traces = useMemo<Data[]>(
    () => [
      {
        type: 'bar',
        x: labels,
        y: data.ratios,
        marker: { color: CLASS_COLORS[0] },
        name: 'Частка дисперсії',
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        x: labels,
        y: data.cumulative.slice(0, data.ratios.length),
        line: { color: '#DDCC77', width: 2 },
        marker: { size: 6 },
        yaxis: 'y2',
        name: 'Кумулятивна',
      },
    ],
    [labels, data],
  )

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      xaxis: { title: { text: 'Головні компоненти' } },
      yaxis: { title: { text: 'Частка дисперсії' }, rangemode: 'tozero' },
      yaxis2: {
        title: { text: 'Кумулятивна' },
        overlaying: 'y',
        side: 'right',
        range: [0, 1],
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
