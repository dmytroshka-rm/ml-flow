import { lazy, Suspense, useMemo, useState } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { RunResult } from '../registry/types'
import { plotlyLayout, plotlyConfig, CLASS_COLORS, MARKER_TRAIN, MARKER_TEST } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: RunResult
  darkMode: boolean
}

type Sub = 'curve' | 'residuals' | 'pred-true'

export function RegressionPlot({ result, darkMode }: Props) {
  const [sub, setSub] = useState<Sub>('curve')
  const { scene, extras } = result
  const curve = extras.regressionCurve

  const xTrain = useMemo(() => Array.from(scene.xTrain), [scene])
  const yTrain = useMemo(() => Array.from(scene.yTrainCoord), [scene])
  const xTest = useMemo(() => Array.from(scene.xTest), [scene])
  const yTest = useMemo(() => Array.from(scene.yTestCoord), [scene])
  const predTest = useMemo(() => Array.from(scene.predTest), [scene])
  const trueTest = useMemo(() => Array.from(scene.labelsTest), [scene])

  const data = useMemo<Data[]>(() => {
    if (sub === 'curve') {
      const traces: Data[] = [
        {
          type: 'scatter',
          mode: 'markers',
          x: xTrain,
          y: yTrain,
          marker: { symbol: MARKER_TRAIN, size: 6, color: CLASS_COLORS[0], opacity: 0.6 },
          name: 'Навчання',
        },
        {
          type: 'scatter',
          mode: 'markers',
          x: xTest,
          y: yTest,
          marker: { symbol: MARKER_TEST, size: 8, color: CLASS_COLORS[1] },
          name: 'Тест',
        },
      ]
      if (curve) {
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: Array.from(curve.x),
          y: Array.from(curve.y),
          line: { color: '#DDCC77', width: 2.5 },
          name: 'Модель',
        })
      }
      return traces
    }
    if (sub === 'residuals') {
      const resid = predTest.map((p, i) => (trueTest[i] as number) - p)
      return [
        {
          type: 'scatter',
          mode: 'markers',
          x: predTest,
          y: resid,
          marker: { symbol: MARKER_TEST, size: 7, color: CLASS_COLORS[1] },
          name: 'Залишки (тест)',
        },
      ]
    }
    // pred-true
    return [
      {
        type: 'scatter',
        mode: 'markers',
        x: trueTest,
        y: predTest,
        marker: { symbol: MARKER_TEST, size: 7, color: CLASS_COLORS[3] },
        name: 'Тест',
      },
    ]
  }, [sub, xTrain, yTrain, xTest, yTest, predTest, trueTest, curve])

  const layout = useMemo<Partial<Layout>>(() => {
    const base = plotlyLayout(darkMode)
    if (sub === 'curve') {
      return {
        ...base,
        xaxis: { title: { text: scene.featureNames[0] } },
        yaxis: { title: { text: 'ціль' } },
        datarevision: result.runSeq,
      }
    }
    if (sub === 'residuals') {
      return {
        ...base,
        xaxis: { title: { text: 'Передбачене' } },
        yaxis: { title: { text: 'Залишок (справжнє − передбачене)' } },
        shapes: [
          {
            type: 'line',
            xref: 'paper',
            x0: 0,
            x1: 1,
            y0: 0,
            y1: 0,
            line: { color: '#888', width: 1, dash: 'dash' },
          },
        ],
        datarevision: result.runSeq,
      }
    }
    const lo = Math.min(...trueTest, ...predTest)
    const hi = Math.max(...trueTest, ...predTest)
    return {
      ...base,
      xaxis: { title: { text: 'Справжнє' } },
      yaxis: { title: { text: 'Передбачене' } },
      shapes: [
        {
          type: 'line',
          x0: lo,
          x1: hi,
          y0: lo,
          y1: hi,
          line: { color: '#888', width: 1, dash: 'dash' },
        },
      ],
      datarevision: result.runSeq,
    }
  }, [sub, darkMode, scene, result.runSeq, trueTest, predTest])

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <SubBtn active={sub === 'curve'} onClick={() => setSub('curve')}>
          Графік моделі
        </SubBtn>
        <SubBtn active={sub === 'residuals'} onClick={() => setSub('residuals')}>
          Залишки
        </SubBtn>
        <SubBtn active={sub === 'pred-true'} onClick={() => setSub('pred-true')}>
          Передбачене / Справжнє
        </SubBtn>
        {sub === 'curve' && !curve && (
          <span className="text-xs text-gray-500">
            Крива недоступна: модель навчена на всіх ознаках; показано 1D-проєкцію.
          </span>
        )}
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

function SubBtn({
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
