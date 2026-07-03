import { useEffect, useMemo } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Play } from 'lucide-react'
import { useCompareStore } from '../store/compareStore'
import { useEngineStore } from '../store/engineStore'
import { useThemeStore } from '../lib/theme'
import { debounce } from '../lib/debounce'
import { CompareTopBar } from '../features/compare/CompareTopBar'
import { CompareColumn } from '../features/compare/CompareColumn'
import { CompareTable } from '../features/compare/CompareTable'

export default function Compare() {
  const initialized = useCompareStore((s) => s.initialized)
  const initFor = useCompareStore((s) => s.initFor)
  const slots = useCompareStore((s) => s.slots)
  const runAllDirty = useCompareStore((s) => s.runAllDirty)
  const ready = useEngineStore((s) => s.status === 'ready' || s.status === 'running')
  const darkMode = useThemeStore((s) => s.theme === 'dark')

  useEffect(() => {
    if (!initialized) initFor('classification')
  }, [initialized, initFor])

  const hasDirty = slots.some((s) => s.status === 'idle' || s.status === 'dirty')
  const debouncedRun = useMemo(() => debounce(() => void runAllDirty(), 500), [runAllDirty])

  // Авто-ран брудних слотів (дебаунс), коли движок готовий.
  useEffect(() => {
    if (ready && hasDirty) debouncedRun()
    return () => debouncedRun.cancel()
  }, [ready, hasDirty, debouncedRun])

  return (
    <Tooltip.Provider delayDuration={200}>
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Порівняння</h1>
        <button
          type="button"
          disabled={!ready || slots.length === 0}
          onClick={() => void runAllDirty()}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-40"
        >
          <Play size={16} /> Тренувати всі
        </button>
      </div>

      <CompareTopBar />

      {slots.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-800 p-8 text-center text-gray-500">
          Додай алгоритми для порівняння (до 4). Усі тренуються на спільному датасеті.
        </p>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {slots.map((slot) => (
            <CompareColumn key={slot.id} slot={slot} darkMode={darkMode} />
          ))}
        </div>
      )}

      <section className="rounded-lg border border-gray-800 bg-gray-900/40 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">Зведена таблиця</h2>
        <CompareTable />
      </section>
    </div>
    </Tooltip.Provider>
  )
}
