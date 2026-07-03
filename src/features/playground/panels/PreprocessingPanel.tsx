import { getAlgorithm, getDataset } from '../../../registry'
import { usePlaygroundStore } from '../../../store/playgroundStore'
import { nFeaturesOf, maxPolyDegree } from '../../../lib/normalize'
import type { ScalerKind } from '../../../registry/types'

const SCALERS: { value: ScalerKind; label: string }[] = [
  { value: 'none', label: 'Без масштабування' },
  { value: 'standard', label: 'StandardScaler' },
  { value: 'minmax', label: 'MinMaxScaler' },
  { value: 'robust', label: 'RobustScaler' },
]

export function PreprocessingPanel() {
  const algorithmId = usePlaygroundStore((s) => s.algorithmId)
  const datasetId = usePlaygroundStore((s) => s.datasetId)
  const datasetParams = usePlaygroundStore((s) => s.datasetParams)
  const useAllFeatures = usePlaygroundStore((s) => s.useAllFeatures)
  const preprocessing = usePlaygroundStore((s) => s.preprocessing)
  const split = usePlaygroundStore((s) => s.split)
  const setPreprocessing = usePlaygroundStore((s) => s.setPreprocessing)
  const setSplit = usePlaygroundStore((s) => s.setSplit)

  const dataset = getDataset(datasetId)
  const task = getAlgorithm(algorithmId).task
  const isUnsup = task === 'clustering' || task === 'dim-reduction'
  const nFeatures = nFeaturesOf(dataset, datasetParams)
  const polyInput = useAllFeatures ? nFeatures : 2
  const maxDeg = maxPolyDegree(polyInput)

  const scalerHint = isUnsup
    ? task === 'clustering'
      ? 'Масштабування змінює відстані, а отже й кластери.'
      : 'Масштабування змінює внесок ознак у проєкцію.'
    : null

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-xs text-gray-400">
        Масштабування ознак
        <select
          value={preprocessing.scaler}
          onChange={(e) => setPreprocessing({ scaler: e.target.value as ScalerKind })}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm text-gray-100"
        >
          {SCALERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {scalerHint && <span className="text-[11px] text-gray-500">{scalerHint}</span>}
      </label>

      {/* Unsupervised: без поліному і без train/test split (K2). */}
      {isUnsup ? null : (
      <>
      <div className="flex flex-col gap-1">
        <label className="flex items-center justify-between text-xs text-gray-400">
          <span>Степінь полінома ознак</span>
          <span className="text-gray-500">
            {preprocessing.polynomialDegree} / макс {maxDeg}
          </span>
        </label>
        <input
          type="range"
          min={1}
          max={maxDeg}
          step={1}
          value={Math.min(preprocessing.polynomialDegree, maxDeg)}
          disabled={maxDeg <= 1}
          onChange={(e) => setPreprocessing({ polynomialDegree: Number(e.target.value) })}
          className="accent-blue-600"
        />
        {maxDeg <= 1 && (
          <span className="text-[11px] text-yellow-500">
            Поліном вимкнено: на {polyInput} ознаках навіть степінь 2 дає забагато ознак.
          </span>
        )}
      </div>

      <hr className="border-gray-800" />

      <div className="flex flex-col gap-1">
        <label className="flex items-center justify-between text-xs text-gray-400">
          <span>Частка тесту</span>
          <span className="text-gray-500">{Math.round(split.testSize * 100)}%</span>
        </label>
        <input
          type="range"
          min={0.05}
          max={0.5}
          step={0.05}
          value={split.testSize}
          onChange={(e) => setSplit({ testSize: Number(e.target.value) })}
          className="accent-blue-600"
        />
      </div>

      <label className="flex flex-col gap-1 text-xs text-gray-400">
        Сід розбиття
        <input
          type="number"
          value={split.randomState}
          onChange={(e) => setSplit({ randomState: Number(e.target.value) })}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        />
      </label>

      <label className="flex items-center gap-2 text-xs text-gray-400">
        <input
          type="checkbox"
          checked={split.stratify}
          onChange={(e) => setSplit({ stratify: e.target.checked })}
        />
        Стратифікувати розбиття (зберегти пропорції класів)
      </label>
      </>
      )}
    </div>
  )
}
