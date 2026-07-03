import { useEffect } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import type { RunResult, TaskType } from '../registry/types'
import { buildVizTabs } from './buildVizTabs'
import { DecisionBoundaryPlot } from './DecisionBoundaryPlot'
import { ConfusionMatrixPlot } from './ConfusionMatrixPlot'
import { RocPrPlot } from './RocPrPlot'
import { RegressionPlot } from './RegressionPlot'
import { MetricsPanel } from './MetricsPanel'
import { FeatureImportancePlot } from './FeatureImportancePlot'
import { CoefficientsView } from './CoefficientsView'
import { TreeViewSvg } from './TreeViewSvg'
import { LossCurvePlot } from './LossCurvePlot'
import { ClusterPlot } from './ClusterPlot'
import { SilhouettePlot } from './SilhouettePlot'
import { ProjectionPlot } from './ProjectionPlot'
import { ExplainedVariancePlot } from './ExplainedVariancePlot'
import { CurvesPanel } from '../features/playground/CurvesPanel'
import { ElbowPanel } from '../features/playground/ElbowPanel'

interface Props {
  task: TaskType
  result: RunResult
  darkMode: boolean
  probaView: boolean
  activeTab: string
  algoParamNames: string[]
  onTabChange: (t: string) => void
  onToggleProba: (v: boolean) => void
  onShowMetricDoc?: (key: string) => void
  onOpenValidationCurve?: () => void
}

const TAB_CLASS =
  'rounded-t px-3 py-1.5 text-sm text-gray-400 data-[state=active]:bg-gray-900 data-[state=active]:text-gray-100'

export function VizTabs({
  task,
  result,
  darkMode,
  probaView,
  activeTab,
  algoParamNames,
  onTabChange,
  onToggleProba,
  onShowMetricDoc,
  onOpenValidationCurve,
}: Props) {
  const tabs = buildVizTabs(task, result.extras, { paramNames: algoParamNames })
  const hasProbaSurface = Boolean(result.extras.probaSurface)

  // Runtime-clamp: activeTab міг стати недоступним після зміни алгоритму/результату (J5, #2.4).
  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((t) => t.id === activeTab)) {
      onTabChange(tabs[0]!.id)
    }
  }, [tabs, activeTab, onTabChange])

  const cm = result.extras.confusionMatrix

  return (
    <Tabs.Root value={activeTab} onValueChange={onTabChange} className="flex min-h-0 flex-1 flex-col">
      <Tabs.List className="flex flex-wrap items-center gap-1 border-b border-gray-800">
        {tabs.map((t) => (
          <Tabs.Trigger key={t.id} value={t.id} className={TAB_CLASS}>
            {t.label}
          </Tabs.Trigger>
        ))}
        {activeTab === 'decision-boundary' && hasProbaSurface && (
          <label className="ml-auto flex items-center gap-2 pr-2 text-xs text-gray-400">
            <input type="checkbox" checked={probaView} onChange={(e) => onToggleProba(e.target.checked)} />
            Показати ймовірності
          </label>
        )}
      </Tabs.List>

      <div className="relative min-h-0 flex-1 pt-2">
        <Tabs.Content value="decision-boundary" className="h-full focus:outline-none">
          <DecisionBoundaryPlot result={result} darkMode={darkMode} probaView={probaView} />
        </Tabs.Content>

        <Tabs.Content value="regression" className="h-full focus:outline-none">
          <RegressionPlot result={result} darkMode={darkMode} />
        </Tabs.Content>

        <Tabs.Content value="cluster" className="h-full focus:outline-none">
          <ClusterPlot result={result} darkMode={darkMode} />
        </Tabs.Content>

        <Tabs.Content value="silhouette" className="h-full focus:outline-none">
          {result.extras.silhouette && <SilhouettePlot result={result} darkMode={darkMode} />}
        </Tabs.Content>

        <Tabs.Content value="projection" className="h-full focus:outline-none">
          <ProjectionPlot result={result} darkMode={darkMode} />
        </Tabs.Content>

        <Tabs.Content value="explained-variance" className="h-full focus:outline-none">
          {result.extras.explainedVariance && (
            <ExplainedVariancePlot data={result.extras.explainedVariance} darkMode={darkMode} />
          )}
        </Tabs.Content>

        <Tabs.Content value="metrics" className="h-full overflow-y-auto focus:outline-none">
          <div className="flex flex-col gap-4">
            <MetricsPanel
              result={result}
              onShowMetricDoc={onShowMetricDoc}
              onOpenValidationCurve={onOpenValidationCurve}
            />
            {cm && (
              <div className="h-80">
                <ConfusionMatrixPlot cm={cm} darkMode={darkMode} />
              </div>
            )}
          </div>
        </Tabs.Content>

        <Tabs.Content value="curves" className="h-full focus:outline-none">
          <CurvesPanel darkMode={darkMode} />
        </Tabs.Content>

        <Tabs.Content value="elbow" className="h-full focus:outline-none">
          <ElbowPanel darkMode={darkMode} />
        </Tabs.Content>

        <Tabs.Content value="roc-pr" className="h-full focus:outline-none">
          {result.extras.rocCurve && <RocPrPlot result={result} darkMode={darkMode} />}
        </Tabs.Content>

        <Tabs.Content value="tree" className="h-full focus:outline-none">
          {result.extras.treeStructure && (
            <TreeViewSvg
              tree={result.extras.treeStructure}
              classNames={result.extras.treeClassNames}
              darkMode={darkMode}
            />
          )}
        </Tabs.Content>

        <Tabs.Content value="fi" className="h-full focus:outline-none">
          {result.extras.featureImportance && (
            <FeatureImportancePlot data={result.extras.featureImportance} darkMode={darkMode} />
          )}
        </Tabs.Content>

        <Tabs.Content value="coef" className="h-full overflow-y-auto focus:outline-none">
          {result.extras.coefficients && <CoefficientsView data={result.extras.coefficients} />}
        </Tabs.Content>

        <Tabs.Content value="loss" className="h-full focus:outline-none">
          {result.extras.lossCurve && <LossCurvePlot loss={result.extras.lossCurve} darkMode={darkMode} />}
        </Tabs.Content>
      </div>
    </Tabs.Root>
  )
}
