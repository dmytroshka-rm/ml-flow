import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Upload, X } from 'lucide-react'
import {
  parseCsv,
  analyzeCsv,
  buildCsvDataset,
  fingerprintCsv,
  type CsvAnalysis,
  type FeatureEncoding,
  type CsvBuildConfig,
} from '../../lib/csv'
import { useCsvStore } from '../../store/csvStore'
import { usePlaygroundStore } from '../../store/playgroundStore'

type Task = 'classification' | 'regression'

export function CsvWizard({ defaultTask }: { defaultTask: Task }) {
  const [open, setOpen] = useState(false)
  const [fileText, setFileText] = useState('')
  const [fileName, setFileName] = useState('csv')
  const [hasHeader, setHasHeader] = useState(true)
  const [analysis, setAnalysis] = useState<CsvAnalysis | null>(null)
  const [targetIndex, setTargetIndex] = useState(0)
  const [task, setTask] = useState<Task>(defaultTask)
  const [encodings, setEncodings] = useState<Record<number, FeatureEncoding>>({})
  const [error, setError] = useState('')

  const setDataset = usePlaygroundStore((s) => s.setDataset)
  const addCsv = useCsvStore((s) => s.add)

  const reset = () => {
    setFileText('')
    setAnalysis(null)
    setError('')
    setEncodings({})
  }

  const onFile = async (file: File) => {
    setError('')
    setFileName(file.name.replace(/\.csv$/i, ''))
    const text = await file.text()
    setFileText(text)
    runAnalyze(text, hasHeader)
  }

  const runAnalyze = (text: string, header: boolean) => {
    try {
      const a = analyzeCsv(parseCsv(text), header)
      setAnalysis(a)
      setTargetIndex(a.columns.length - 1) // остання колонка — типова ціль
      const enc: Record<number, FeatureEncoding> = {}
      for (const c of a.columns) enc[c.index] = c.numeric ? 'numeric' : 'onehot'
      setEncodings(enc)
    } catch (e) {
      setAnalysis(null)
      setError((e as Error).message)
    }
  }

  const submit = () => {
    if (!analysis) return
    try {
      const config: CsvBuildConfig = { targetIndex, task, encodings }
      const built = buildCsvDataset(analysis, config)
      const fp = fingerprintCsv(fileText, config, hasHeader)
      const token = addCsv(built, fileName, task, fp)
      setDataset(token)
      setOpen(false)
      reset()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="flex items-center justify-center gap-1.5 rounded border border-dashed border-gray-700 px-3 py-1.5 text-xs text-gray-300 hover:border-blue-600 hover:text-gray-100"
        >
          <Upload size={13} /> Завантажити CSV
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 max-h-[85vh] w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-gray-700 bg-gray-900 p-5 text-gray-100 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold">Завантаження CSV</Dialog.Title>
            <Dialog.Close className="text-gray-500 hover:text-gray-200">
              <X size={18} />
            </Dialog.Close>
          </div>

          <div className="flex flex-col gap-3 text-sm">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])}
              className="text-xs text-gray-400 file:mr-2 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-white"
            />
            <label className="flex items-center gap-2 text-xs text-gray-400">
              <input
                type="checkbox"
                checked={hasHeader}
                onChange={(e) => {
                  setHasHeader(e.target.checked)
                  if (fileText) runAnalyze(fileText, e.target.checked)
                }}
              />
              Перший рядок — заголовок
            </label>

            {error && (
              <div className="rounded border border-red-700/50 bg-red-900/20 px-3 py-2 text-red-300">{error}</div>
            )}

            {analysis && (
              <>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400">Тип задачі:</span>
                  {(['classification', 'regression'] as Task[]).map((t) => (
                    <label key={t} className="flex items-center gap-1 text-xs">
                      <input type="radio" checked={task === t} onChange={() => setTask(t)} />
                      {t === 'classification' ? 'Класифікація' : 'Регресія'}
                    </label>
                  ))}
                </div>

                <div className="max-h-64 overflow-y-auto rounded border border-gray-800">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-gray-900 text-gray-500">
                      <tr>
                        <th className="px-2 py-1 text-left">Колонка</th>
                        <th className="px-2 py-1 text-left">Тип</th>
                        <th className="px-2 py-1 text-left">Ціль</th>
                        <th className="px-2 py-1 text-left">Кодування</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.columns.map((c) => (
                        <tr key={c.index} className="border-t border-gray-800">
                          <td className="px-2 py-1 text-gray-200">{c.name}</td>
                          <td className="px-2 py-1 text-gray-500">
                            {c.numeric ? 'число' : `категорія (${c.uniqueCount})`}
                          </td>
                          <td className="px-2 py-1">
                            <input
                              type="radio"
                              checked={targetIndex === c.index}
                              onChange={() => setTargetIndex(c.index)}
                            />
                          </td>
                          <td className="px-2 py-1">
                            {targetIndex === c.index ? (
                              <span className="text-gray-600">—</span>
                            ) : (
                              <select
                                value={encodings[c.index] ?? 'numeric'}
                                onChange={(e) =>
                                  setEncodings((s) => ({ ...s, [c.index]: e.target.value as FeatureEncoding }))
                                }
                                className="rounded border border-gray-700 bg-gray-900 px-1 py-0.5"
                              >
                                {c.numeric && <option value="numeric">число</option>}
                                <option value="onehot">one-hot</option>
                                <option value="ordinal">ordinal (обережно)</option>
                                <option value="ignored">ігнорувати</option>
                              </select>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={submit}
                  className="self-start rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-500"
                >
                  Завантажити датасет
                </button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
