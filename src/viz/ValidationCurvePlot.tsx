import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout, Shape } from 'plotly.js'
import type { ValidationCurveResult } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'
import { bandTraces, bestTestIndex, TRAIN_COLOR, TEST_COLOR } from './curveShared'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: ValidationCurveResult
  currentValue: number | null // поточне значення параметра (вертикальна лінія)
  logScale: boolean
  darkMode: boolean
}

const SCORE_LABEL: Record<string, string> = { accuracy: 'Точність', r2: 'R²' }

export function ValidationCurvePlot({ result, currentValue, logScale, darkMode }: Props) {
  const traces = useMemo<Data[]>(
    () => [
      ...bandTraces(result.values, result.trainMean, result.trainStd, TRAIN_COLOR, 'train'),
      ...bandTraces(result.values, result.testMean, result.testStd, TEST_COLOR, 'test (CV)'),
    ],
    [result],
  )

  const layout = useMemo<Partial<Layout>>(() => {
    const shapes: Partial<Shape>[] = []
    const best = bestTestIndex(result.testMean)
    // Орієнтовні зони: зліва від піка test — «недонавчання», справа — «перенавчання».
    if (best > 0) {
      shapes.push({
        type: 'rect', xref: 'x', yref: 'paper', x0: result.values[0], x1: result.values[best],
        y0: 0, y1: 1, fillcolor: 'rgba(136,204,238,0.06)', line: { width: 0 }, layer: 'below',
      })
    }
    if (best >= 0 && best < result.values.length - 1) {
      shapes.push({
        type: 'rect', xref: 'x', yref: 'paper', x0: result.values[best], x1: result.values[result.values.length - 1],
        y0: 0, y1: 1, fillcolor: 'rgba(204,102,119,0.06)', line: { width: 0 }, layer: 'below',
      })
    }
    // Вертикальна лінія поточного значення (guard: finite + log>0 виконано у панелі).
    if (currentValue != null && Number.isFinite(currentValue)) {
      shapes.push({
        type: 'line', xref: 'x', yref: 'paper', x0: currentValue, x1: currentValue,
        y0: 0, y1: 1, line: { color: '#DDCC77', width: 2, dash: 'dash' },
      })
    }
    return {
      ...plotlyLayout(darkMode),
      shapes,
      xaxis: { title: { text: result.param }, type: logScale ? 'log' : 'linear' },
      yaxis: { title: { text: SCORE_LABEL[result.scoring] ?? result.scoring } },
    }
  }, [result, currentValue, logScale, darkMode])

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
