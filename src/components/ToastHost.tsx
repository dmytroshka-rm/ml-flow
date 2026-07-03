import { useEffect } from 'react'
import { X } from 'lucide-react'
import { useToastStore } from '../store/toastStore'

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <ToastCard key={t.id} id={t.id} title={t.title} body={t.body} onDismiss={dismiss} />
      ))}
    </div>
  )
}

function ToastCard({
  id,
  title,
  body,
  onDismiss,
}: {
  id: number
  title: string
  body?: string
  onDismiss: (id: number) => void
}) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(id), 7000)
    return () => clearTimeout(timer)
  }, [id, onDismiss])

  return (
    <div className="pointer-events-auto rounded-lg border border-gray-700 bg-gray-900 p-3 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-semibold text-gray-100">{title}</div>
        <button
          type="button"
          aria-label="Закрити"
          onClick={() => onDismiss(id)}
          className="text-gray-500 hover:text-gray-200"
        >
          <X size={14} />
        </button>
      </div>
      {body && <div className="mt-1 text-xs text-gray-400">{body}</div>}
    </div>
  )
}
