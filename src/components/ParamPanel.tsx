import * as Collapsible from '@radix-ui/react-collapsible'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import type { AlgorithmSpec } from '../registry/types'
import { ParamControl } from './ParamControl'

interface Props {
  algo: AlgorithmSpec
  values: Record<string, unknown>
  onChange: (name: string, value: unknown) => void
  onReset: () => void
  onShowDoc?: (name: string) => void
}

export function ParamPanel({ algo, values, onChange, onReset, onShowDoc }: Props) {
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const primary = algo.params.filter((p) => p.tier === 'primary')
  const advanced = algo.params.filter((p) => p.tier === 'advanced')

  return (
    <div className="flex flex-col gap-4">
      {primary.map((spec) => (
        <ParamControl
          key={spec.name}
          spec={spec}
          value={values[spec.name]}
          allParams={values}
          onChange={(v) => onChange(spec.name, v)}
          onShowDoc={onShowDoc ? () => onShowDoc(spec.name) : undefined}
        />
      ))}

      {advanced.length > 0 && (
        <Collapsible.Root open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <Collapsible.Trigger className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200">
            <ChevronRight
              size={14}
              className={advancedOpen ? 'rotate-90 transition-transform' : 'transition-transform'}
            />
            Додатково
          </Collapsible.Trigger>
          <Collapsible.Content className="mt-4 flex flex-col gap-4">
            {advanced.map((spec) => (
              <ParamControl
                key={spec.name}
                spec={spec}
                value={values[spec.name]}
                allParams={values}
                onChange={(v) => onChange(spec.name, v)}
              />
            ))}
          </Collapsible.Content>
        </Collapsible.Root>
      )}

      <button
        type="button"
        onClick={onReset}
        className="flex items-center gap-1.5 self-start text-sm text-gray-400 hover:text-gray-200"
      >
        <RotateCcw size={14} />
        Скинути параметри
      </button>
    </div>
  )
}
