import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import { plotlyLayout, plotlyConfig } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

export function LossCurvePlot({
  loss,
  darkMode,
}: {
  loss: number[]
  darkMode: boolean
}) {
  const data = useMemo<Data[]>(
    () => [
      {
        type: 'scatter',
        mode: 'lines',
        x: loss.map((_, i) => i + 1),
        y: loss,
        line: { color: '#CC6677', width: 2 },
        name: 'Втрата',
      },
    ],
    [loss],
  )

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      showlegend: false,
      xaxis: { title: { text: 'Епоха' } },
      yaxis: { title: { text: 'Втрата (loss)' } },
    }),
    [darkMode],
  )

  return (
    <Suspense fallback={<div className="h-full w-full animate-pulse rounded bg-gray-800" />}>
      <Plot
        data={data}
        layout={layout}
        config={plotlyConfig()}
        useResizeHandler
        style={{ width: '100%', height: '100%' }}
      />
    </Suspense>
  )
}
