import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout, Shape } from 'plotly.js'
import type { CvScoresResult } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'
import { TEST_COLOR } from './curveShared'

const Plot = lazy(() => import('./LazyPlot'))

const SCORE_LABEL: Record<string, string> = { accuracy: 'Точність', r2: 'R²' }

export function CvScoresPlot({
  result,
  darkMode,
}: {
  result: CvScoresResult
  darkMode: boolean
}) {
  const labels = useMemo(
    () => result.scores.map((_, i) => `Фолд ${i + 1}`),
    [result],
  )

  const traces = useMemo<Data[]>(
    () => [
      {
        type: 'bar',
        x: labels,
        y: result.scores,
        marker: { color: TEST_COLOR },
        name: SCORE_LABEL[result.scoring] ?? result.scoring,
      },
    ],
    [labels, result],
  )

  const layout = useMemo<Partial<Layout>>(() => {
    const shapes: Partial<Shape>[] = []
    if (result.mean != null) {
      shapes.push({
        type: 'line', xref: 'paper', yref: 'y', x0: 0, x1: 1,
        y0: result.mean, y1: result.mean, line: { color: '#DDCC77', width: 2, dash: 'dash' },
      })
    }
    return {
      ...plotlyLayout(darkMode),
      showlegend: false,
      shapes,
      xaxis: { title: { text: '' } },
      yaxis: { title: { text: SCORE_LABEL[result.scoring] ?? result.scoring }, rangemode: 'tozero' },
    }
  }, [result, darkMode])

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
