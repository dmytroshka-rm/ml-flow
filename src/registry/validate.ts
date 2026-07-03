import type { ParamSpec } from './types'

/**
 * Перевіряє значення параметра проти його ParamSpec.
 * Повертає повідомлення про помилку (укр.) або null, якщо валідно.
 * Єдина точка правди для: тест реєстру, UI-контроль, normalize (DRY).
 */
export function validateParamValue(spec: ParamSpec, value: unknown): string | null {
  switch (spec.kind) {
    case 'number':
    case 'int': {
      if (spec.kind === 'int' && spec.noneable && value === null) return null
      if (typeof value !== 'number' || !Number.isFinite(value))
        return `${spec.name}: очікується число`
      if (spec.kind === 'int' && !Number.isInteger(value))
        return `${spec.name}: очікується ціле число`
      if (value < spec.min || value > spec.max)
        return `${spec.name}: поза діапазоном [${spec.min}, ${spec.max}]`
      return null
    }
    case 'select': {
      if (!spec.options.some((o) => o.value === value))
        return `${spec.name}: значення поза списком опцій`
      return null
    }
    case 'bool': {
      if (typeof value !== 'boolean') return `${spec.name}: очікується булеве значення`
      return null
    }
  }
}

/**
 * Приводить значення до валідного: клампить числа у [min,max], невалідний select/тип → default.
 * Для noneable+null повертає null. Використовує normalize (I3) для уникнення дублювання логіки.
 */
export function coerceParamValue(spec: ParamSpec, value: unknown): number | string | boolean | null {
  switch (spec.kind) {
    case 'number':
    case 'int': {
      if (spec.kind === 'int' && spec.noneable && value === null) return null
      const n = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(n)) return spec.default
      const clamped = Math.min(spec.max, Math.max(spec.min, n))
      return spec.kind === 'int' ? Math.round(clamped) : clamped
    }
    case 'select':
      return spec.options.some((o) => o.value === value) ? (value as string) : spec.default
    case 'bool':
      return typeof value === 'boolean' ? value : spec.default
  }
}
