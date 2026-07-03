import * as Tooltip from '@radix-ui/react-tooltip'
import { HelpCircle } from 'lucide-react'

export function InfoTooltip({ text }: { text: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label="Пояснення"
          className="text-gray-500 hover:text-gray-300"
        >
          <HelpCircle size={14} />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="top"
          align="start"
          className="max-w-xs rounded bg-gray-800 px-3 py-2 text-xs text-gray-100 shadow-lg"
        >
          {text}
          <Tooltip.Arrow className="fill-gray-800" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
