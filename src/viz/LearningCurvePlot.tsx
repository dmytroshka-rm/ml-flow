import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { LearningCurveResult } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'
import { bandTraces, TRAIN_COLOR, TEST_COLOR } from './curveShared'

const Plot = lazy(() => import('./LazyPlot'))

const SCORE_LABEL: Record<string, string> = { accuracy: 'Точність', r2: 'R²' }

export function LearningCurvePlot({
  result,
  darkMode,
}: {
  result: LearningCurveResult
  darkMode: boolean
}) {
  const traces = useMemo<Data[]>(
    () => [
      ...bandTraces(result.trainSizes, result.trainMean, result.trainStd, TRAIN_COLOR, 'train'),
      ...bandTraces(result.trainSizes, result.testMean, result.testStd, TEST_COLOR, 'test (CV)'),
    ],
    [result],
  )

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      xaxis: { title: { text: 'Розмір навчальної вибірки' } },
      yaxis: { title: { text: SCORE_LABEL[result.scoring] ?? result.scoring } },
    }),
    [result, darkMode],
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
