import * as Slider from '@radix-ui/react-slider'
import * as Select from '@radix-ui/react-select'
import * as Switch from '@radix-ui/react-switch'
import { ChevronDown, Check, BookOpen } from 'lucide-react'
import type { ParamSpec } from '../registry/types'
import { valueToSlider, sliderToValue } from '../lib/logScale'
import { InfoTooltip } from './InfoTooltip'

interface Props {
  spec: ParamSpec
  value: unknown
  onChange: (v: unknown) => void
  allParams: Record<string, unknown>
  /** Динамічний максимум (напр. degree.max за useAllFeatures/nFeatures). */
  maxOverride?: number
  /** «?» → відкрити теорію параметра (params/<algoId>/<name>.md). */
  onShowDoc?: () => void
}

const LOG_STEPS = 1000

export function ParamControl({ spec, value, onChange, allParams, maxOverride, onShowDoc }: Props) {
  // Прихований параметр (visibleWhen не виконано) не рендериться.
  if (spec.visibleWhen) {
    const controlVal = allParams[spec.visibleWhen.param]
    if (!spec.visibleWhen.in.includes(controlVal as string | number | boolean)) return null
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <label className="text-sm text-gray-300">{spec.label}</label>
        <InfoTooltip text={spec.short} />
        {onShowDoc && (
          <button
            type="button"
            aria-label="Теорія параметра"
            onClick={onShowDoc}
            className="text-gray-500 hover:text-blue-400"
          >
            <BookOpen size={13} />
          </button>
        )}
      </div>
      {renderControl(spec, value, onChange, maxOverride)}
    </div>
  )
}

function renderControl(
  spec: ParamSpec,
  value: unknown,
  onChange: (v: unknown) => void,
  maxOverride?: number,
) {
  switch (spec.kind) {
    case 'number':
      return <NumericControl spec={spec} value={Number(value)} onChange={onChange} maxOverride={maxOverride} />
    case 'int':
      if (spec.noneable) return <NoneableIntControl spec={spec} value={value} onChange={onChange} />
      return <NumericControl spec={spec} value={Number(value)} onChange={onChange} maxOverride={maxOverride} />
    case 'select':
      return <SelectControl spec={spec} value={String(value)} onChange={onChange} />
    case 'bool':
      return (
        <Switch.Root
          checked={Boolean(value)}
          onCheckedChange={onChange}
          className="relative h-5 w-9 rounded-full bg-gray-700 data-[state=checked]:bg-blue-600"
        >
          <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
        </Switch.Root>
      )
  }
}

function NumericControl({
  spec,
  value,
  onChange,
  maxOverride,
}: {
  spec: Extract<ParamSpec, { kind: 'number' | 'int' }>
  value: number
  onChange: (v: number) => void
  maxOverride?: number
}) {
  const isLog = spec.kind === 'number' && spec.logScale === true
  const effMax = maxOverride !== undefined ? Math.min(maxOverride, spec.max) : spec.max
  const disabled = effMax <= spec.min

  const sliderValue = isLog
    ? valueToSlider(value, spec.min, spec.max) * LOG_STEPS
    : value
  const sliderMin = isLog ? 0 : spec.min
  const sliderMax = isLog ? LOG_STEPS : effMax
  const sliderStep = isLog ? 1 : (spec.step ?? 1)

  const handleSlider = ([pos]: number[]) => {
    if (pos === undefined) return
    const next = isLog ? sliderToValue(pos / LOG_STEPS, spec.min, spec.max) : pos
    onChange(spec.kind === 'int' ? Math.round(next) : roundStep(next, spec.step ?? 1))
  }

  return (
    <div className="flex items-center gap-3">
      <Slider.Root
        className="relative flex h-5 flex-1 touch-none items-center"
        value={[Math.min(sliderValue, sliderMax)]}
        min={sliderMin}
        max={sliderMax}
        step={sliderStep}
        disabled={disabled}
        onValueChange={handleSlider}
      >
        <Slider.Track className="relative h-1 flex-1 rounded-full bg-gray-700">
          <Slider.Range className="absolute h-full rounded-full bg-blue-600" />
        </Slider.Track>
        <Slider.Thumb className="block h-4 w-4 rounded-full bg-white shadow focus:outline-none focus:ring-2 focus:ring-blue-400" />
      </Slider.Root>
      <input
        type="number"
        className="w-24 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
        value={value}
        min={spec.min}
        max={effMax}
        step={spec.step ?? 1}
        disabled={disabled}
        onChange={(e) => {
          const n = Number(e.target.value)
          if (Number.isFinite(n)) onChange(spec.kind === 'int' ? Math.round(n) : n)
        }}
      />
    </div>
  )
}

// int + noneable: світч «без обмеження» (null) або числове значення.
function NoneableIntControl({
  spec,
  value,
  onChange,
}: {
  spec: Extract<ParamSpec, { kind: 'int' }>
  value: unknown
  onChange: (v: unknown) => void
}) {
  const isNone = value === null
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-xs text-gray-400">
        <Switch.Root
          checked={isNone}
          onCheckedChange={(on) => onChange(on ? null : spec.default)}
          className="relative h-5 w-9 rounded-full bg-gray-700 data-[state=checked]:bg-blue-600"
        >
          <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
        </Switch.Root>
        Без обмеження
      </label>
      {!isNone && (
        <NumericControl spec={spec} value={Number(value)} onChange={onChange} />
      )}
    </div>
  )
}

function roundStep(value: number, step: number): number {
  const decimals = (String(step).split('.')[1] ?? '').length
  return Number(value.toFixed(Math.min(decimals, 6)))
}

function SelectControl({
  spec,
  value,
  onChange,
}: {
  spec: Extract<ParamSpec, { kind: 'select' }>
  value: string
  onChange: (v: string) => void
}) {
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger className="flex items-center justify-between rounded border border-gray-700 bg-gray-900 px-3 py-1.5 text-sm text-gray-100">
        <Select.Value />
        <Select.Icon>
          <ChevronDown size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="rounded border border-gray-700 bg-gray-900 text-sm text-gray-100 shadow-lg">
          <Select.Viewport className="p-1">
            {spec.options.map((opt) => (
              <Select.Item
                key={opt.value}
                value={opt.value}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 data-[highlighted]:bg-blue-600 data-[highlighted]:outline-none"
              >
                <Select.ItemText>{opt.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={14} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}
