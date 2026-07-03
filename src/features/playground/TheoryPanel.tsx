import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronRight, ArrowLeft } from 'lucide-react'
import { getAlgorithmContent } from '../../registry'
import { MarkdownView } from '../../components/MarkdownView'

export interface TheoryOverride {
  title: string
  content: string
}

interface Props {
  algoId: string
  override: TheoryOverride | null
  onClearOverride: () => void
}

const STORAGE_KEY = 'mlflow:theory-collapsed'

function readCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(STORAGE_KEY) === '1'
}

export function TheoryPanel({ algoId, override, onClearOverride }: Props) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const article = getAlgorithmContent(algoId)

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    if (typeof window !== 'undefined')
      window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
  }

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label="Показати теорію"
        className="flex h-full w-10 flex-col items-center gap-2 rounded-lg border border-gray-800 bg-gray-900/40 py-3 text-gray-400 hover:text-gray-200"
      >
        <BookOpen size={18} />
        <span className="[writing-mode:vertical-rl] text-xs">Теорія</span>
      </button>
    )
  }

  return (
    <aside className="flex h-full flex-col overflow-hidden rounded-lg border border-gray-800 bg-gray-900/40">
      <div className="flex items-center justify-between border-b border-gray-800 px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-200">
          <BookOpen size={15} /> Теорія
        </span>
        <button
          type="button"
          onClick={toggle}
          aria-label="Згорнути теорію"
          className="text-gray-500 hover:text-gray-200"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {override ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onClearOverride}
              className="flex items-center gap-1 self-start text-xs text-blue-400 hover:text-blue-300"
            >
              <ArrowLeft size={13} /> До статті
            </button>
            <h3 className="text-sm font-semibold text-gray-100">{override.title}</h3>
            <MarkdownView source={override.content} />
          </div>
        ) : (
          <>
            {article ? (
              <MarkdownView source={article} />
            ) : (
              <p className="text-sm text-gray-500">Стаття скоро з’явиться.</p>
            )}
            <Link
              to={`/learn/${algoId}`}
              className="mt-3 inline-block text-xs text-blue-400 hover:text-blue-300"
            >
              Повна стаття →
            </Link>
          </>
        )}
      </div>
    </aside>
  )
}
