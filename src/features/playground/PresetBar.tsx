import { useNavigate } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import type { PresetSpec } from '../../registry/types'
import { getPresetsForAlgorithm } from '../../registry'
import { usePlaygroundStore, buildCoreState } from '../../store/playgroundStore'
import { useToastStore } from '../../store/toastStore'
import { encodeState } from '../../lib/urlState'

export function PresetBar({ algoId }: { algoId: string }) {
  const navigate = useNavigate()
  const pushToast = useToastStore((s) => s.push)
  const initFor = usePlaygroundStore((s) => s.initFor)
  const presets = getPresetsForAlgorithm(algoId)

  if (presets.length === 0) return null

  const apply = (preset: PresetSpec) => {
    // reset-до-дефолтів + merge preset + normalize — усе в buildCoreState (#36).
    if (preset.algorithmId !== algoId) {
      // Інший алгоритм: кодуємо стан у URL і навігуємо — useUrlSync прочитає його при зміні :algoId.
      const core = buildCoreState(preset.algorithmId, preset.state)
      const qs = encodeState(core)
      navigate(`/playground/${preset.algorithmId}${qs ? `?${qs}` : ''}`)
    } else {
      initFor(preset.algorithmId, preset.state)
    }
    pushToast(preset.title, preset.story)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1 text-xs text-gray-500">
        <Sparkles size={13} /> Сценарії:
      </span>
      {presets.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => apply(p)}
          title={p.story}
          className="rounded-full border border-gray-700 bg-gray-800 px-3 py-1 text-xs text-gray-200 hover:border-blue-600 hover:text-white"
        >
          {p.title}
        </button>
      ))}
    </div>
  )
}
