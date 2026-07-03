import { useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { useEngineStore } from '../../store/engineStore'
import { usePlaygroundStore } from '../../store/playgroundStore'
import { useThemeStore } from '../../lib/theme'
import { useUrlSync } from '../../lib/urlState'
import { getParamContent, getMetricContent, getAlgorithm } from '../../registry'
import { defaultSweepParam } from '../../lib/buildAnalysis'
import { usePlayground } from './usePlayground'
import { LeftPanel } from './LeftPanel'
import { CenterPanel } from './CenterPanel'
import { TheoryPanel, type TheoryOverride } from './TheoryPanel'

const METRIC_TITLES: Record<string, string> = {
  accuracy: 'Точність',
  precision_macro: 'Precision (macro)',
  recall_macro: 'Recall (macro)',
  f1_macro: 'F1 (macro)',
  roc_auc: 'ROC AUC',
}

export function PlaygroundPage({ algoId }: { algoId: string }) {
  useUrlSync(algoId) // READ (init стору з URL) + WRITE (стан → URL)

  const { run, cancel, isRunning, lastResult, lastError } = usePlayground()
  const algo = getAlgorithm(algoId)
  const engineStatus = useEngineStore((s) => s.status)
  const darkMode = useThemeStore((s) => s.theme === 'dark')

  const activeVizTab = usePlaygroundStore((s) => s.activeVizTab)
  const probaView = usePlaygroundStore((s) => s.probaView)
  const setActiveVizTab = usePlaygroundStore((s) => s.setActiveVizTab)
  const setProbaView = usePlaygroundStore((s) => s.setProbaView)
  const setActiveCurveKind = usePlaygroundStore((s) => s.setActiveCurveKind)
  const setActiveSweepParam = usePlaygroundStore((s) => s.setActiveSweepParam)

  // Хінт оверфітингу → відкрити саме валідаційну криву з дефолтним свіп-параметром.
  const openValidationCurve = () => {
    setActiveVizTab('curves')
    setActiveCurveKind('validation-curve')
    setActiveSweepParam(defaultSweepParam(algo))
  }

  const [override, setOverride] = useState<TheoryOverride | null>(null)

  const ready = engineStatus === 'ready' || engineStatus === 'running'

  const showParamDoc = (name: string) => {
    const content = getParamContent(algoId, name)
    const spec = algo.params.find((p) => p.name === name)
    if (content) setOverride({ title: spec?.label ?? name, content })
  }
  const showMetricDoc = (key: string) => {
    const content = getMetricContent(key)
    if (content) setOverride({ title: METRIC_TITLES[key] ?? key, content })
  }

  return (
    <Tooltip.Provider delayDuration={200}>
      {/* Мобільний: вертикальний стек (Дані/Параметри → Графік → Теорія); ≥lg — три колонки. */}
      <div className="grid h-full grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[320px_1fr_300px] lg:overflow-hidden">
        <LeftPanel
          algo={algo}
          ready={ready}
          isRunning={isRunning}
          onTrain={() => void run()}
          onCancel={cancel}
          onShowParamDoc={showParamDoc}
        />

        <div className="flex min-h-[60vh] flex-col lg:min-h-0">
          <CenterPanel
            algoId={algoId}
            task={algo.task}
            result={lastResult}
            error={lastError}
            ready={ready}
            isRunning={isRunning}
            darkMode={darkMode}
            probaView={probaView}
            activeVizTab={activeVizTab}
            algoParamNames={algo.params.map((p) => p.name)}
            onTab={setActiveVizTab}
            onProba={setProbaView}
            onShowMetricDoc={showMetricDoc}
            onOpenValidationCurve={openValidationCurve}
          />
        </div>

        <TheoryPanel
          algoId={algoId}
          override={override}
          onClearOverride={() => setOverride(null)}
        />
      </div>
    </Tooltip.Provider>
  )
}
