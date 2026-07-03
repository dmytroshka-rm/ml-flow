interface Props {
  nFeatures: number
  featureX: number
  featureY: number
  onChange: (featureX: number, featureY: number) => void
}

// Селектор пари ознак для 2D-візуалізації n-вимірного датасета. optionsY виключає featureX (#18).
export function FeaturePairSelector({ nFeatures, featureX, featureY, onChange }: Props) {
  const indices = Array.from({ length: nFeatures }, (_, i) => i)

  return (
    <div className="flex gap-2">
      <label className="flex flex-1 flex-col gap-1 text-xs text-gray-400">
        Вісь X
        <select
          value={featureX}
          onChange={(e) => {
            const fx = Number(e.target.value)
            onChange(fx, fx === featureY ? (fx + 1) % nFeatures : featureY)
          }}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        >
          {indices.map((i) => (
            <option key={i} value={i}>
              ознака {i}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-1 flex-col gap-1 text-xs text-gray-400">
        Вісь Y
        <select
          value={featureY}
          onChange={(e) => onChange(featureX, Number(e.target.value))}
          className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        >
          {indices
            .filter((i) => i !== featureX)
            .map((i) => (
              <option key={i} value={i}>
                ознака {i}
              </option>
            ))}
        </select>
      </label>
    </div>
  )
}
