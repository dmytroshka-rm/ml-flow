import { Dices } from 'lucide-react'
import type { AlgorithmSpec } from '../../../registry/types'
import { getDatasetsForTask, getDataset } from '../../../registry'
import { usePlaygroundStore } from '../../../store/playgroundStore'
import { nFeaturesOf } from '../../../lib/normalize'
import { ParamControl } from '../../../components/ParamControl'
import { FeaturePairSelector } from '../../../components/FeaturePairSelector'
import { CsvWizard } from '../CsvWizard'

export function DatasetPanel({ algo }: { algo: AlgorithmSpec }) {
  const datasetId = usePlaygroundStore((s) => s.datasetId)
  const datasetParams = usePlaygroundStore((s) => s.datasetParams)
  const datasetRandomState = usePlaygroundStore((s) => s.datasetRandomState)
  const featureX = usePlaygroundStore((s) => s.featureX)
  const featureY = usePlaygroundStore((s) => s.featureY)
  const useAllFeatures = usePlaygroundStore((s) => s.useAllFeatures)
  const setDataset = usePlaygroundStore((s) => s.setDataset)
  const setDatasetParam = usePlaygroundStore((s) => s.setDatasetParam)
  const applyState = usePlaygroundStore((s) => s.applyState)

  const dataset = getDataset(datasetId)
  const compatible = getDatasetsForTask(algo.task)
  const nFeatures = nFeaturesOf(dataset, datasetParams)

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-xs text-gray-400">
        Датасет
        <select
          value={datasetId}
          onChange={(e) => setDataset(e.target.value)}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm text-gray-100"
        >
          {compatible.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>

      {(algo.task === 'classification' || algo.task === 'regression') && (
        <CsvWizard defaultTask={algo.task} />
      )}

      {dataset.generator?.params.map((spec) => (
        <ParamControl
          key={spec.name}
          spec={spec}
          value={datasetParams[spec.name]}
          allParams={datasetParams}
          onChange={(v) => setDatasetParam(spec.name, Number(v))}
        />
      ))}

      <div className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-xs text-gray-400">
          Сід датасета
          <input
            type="number"
            value={datasetRandomState}
            onChange={(e) => applyState({ datasetRandomState: Number(e.target.value) })}
            className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
          />
        </label>
        <button
          type="button"
          aria-label="Новий сід"
          onClick={() => applyState({ datasetRandomState: Math.floor(Math.random() * 100000) })}
          className="rounded border border-gray-700 bg-gray-800 p-2 text-gray-300 hover:text-white"
        >
          <Dices size={16} />
        </button>
      </div>

      {/* Регресія тренує на 1 ознаці → один селектор; класифікація — пара. J8. */}
      {algo.task === 'regression' && nFeatures > 1 && (
        <div className="flex flex-col gap-3 rounded border border-gray-800 p-2">
          <label className="flex flex-col gap-1 text-xs text-gray-400">
            Ознака для графіка / моделі
            <select
              value={featureX}
              onChange={(e) => applyState({ featureX: Number(e.target.value) })}
              className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
            >
              {Array.from({ length: nFeatures }, (_, i) => (
                <option key={i} value={i}>
                  ознака {i}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-400">
            <input
              type="checkbox"
              checked={useAllFeatures}
              onChange={(e) => applyState({ useAllFeatures: e.target.checked })}
            />
            Тренувати на всіх {nFeatures} ознаках (крива моделі не малюється)
          </label>
        </div>
      )}

      {/* Зниження розмірності — завжди всі ознаки, селектор не потрібен (K7). */}
      {algo.task === 'dim-reduction' && (
        <div className="rounded border border-gray-800 p-2 text-xs text-gray-400">
          Проєкція з {nFeatures} ознак у 2D. Метод сам обирає осі — вибір пари не потрібен.
        </div>
      )}

      {/* Класифікація і кластеризація — пара ознак для 2D-сцени (K7). */}
      {(algo.task === 'classification' || algo.task === 'clustering') && nFeatures > 2 && (
        <div className="flex flex-col gap-3 rounded border border-gray-800 p-2">
          <FeaturePairSelector
            nFeatures={nFeatures}
            featureX={featureX}
            featureY={featureY}
            onChange={(fx, fy) => applyState({ featureX: fx, featureY: fy })}
          />
          <label className="flex items-center gap-2 text-xs text-gray-400">
            <input
              type="checkbox"
              checked={useAllFeatures}
              onChange={(e) => applyState({ useAllFeatures: e.target.checked })}
            />
            {algo.task === 'clustering'
              ? `Кластеризувати за всіма ${nFeatures} ознаками (регіони не малюються)`
              : `Тренувати на всіх ${nFeatures} ознаках (межа рішень не малюється)`}
          </label>
        </div>
      )}
    </div>
  )
}
