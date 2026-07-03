import { describe, it, expect } from 'vitest'
import { validateParamValue, coerceParamValue } from './validate'
import type { ParamSpec } from './types'

const numSpec: ParamSpec = {
  name: 'C',
  label: 'C',
  short: 'c',
  kind: 'number',
  min: 0.01,
  max: 100,
  step: 0.01,
  default: 1,
  tier: 'primary',
}

const intSpec: ParamSpec = {
  name: 'k',
  label: 'k',
  short: 'k',
  kind: 'int',
  min: 1,
  max: 50,
  default: 5,
  tier: 'primary',
}

const noneableSpec: ParamSpec = {
  name: 'max_depth',
  label: 'md',
  short: 'md',
  kind: 'int',
  min: 1,
  max: 20,
  default: 5,
  noneable: true,
  tier: 'advanced',
}

const selectSpec: ParamSpec = {
  name: 'kernel',
  label: 'kernel',
  short: 'k',
  kind: 'select',
  options: [
    { value: 'rbf', label: 'rbf' },
    { value: 'linear', label: 'linear' },
  ],
  default: 'rbf',
  tier: 'primary',
}

describe('validateParamValue', () => {
  it('число в діапазоні → null', () => {
    expect(validateParamValue(numSpec, 1)).toBeNull()
  })
  it('число поза діапазоном → помилка', () => {
    expect(validateParamValue(numSpec, 1000)).toContain('поза діапазоном')
  })
  it('нечислове значення → помилка', () => {
    expect(validateParamValue(numSpec, 'abc')).toContain('число')
  })
  it('int з дробовою частиною → помилка', () => {
    expect(validateParamValue(intSpec, 3.5)).toContain('ціле')
  })
  it('noneable int + null → null', () => {
    expect(validateParamValue(noneableSpec, null)).toBeNull()
  })
  it('select у списку → null', () => {
    expect(validateParamValue(selectSpec, 'linear')).toBeNull()
  })
  it('select поза списком → помилка', () => {
    expect(validateParamValue(selectSpec, 'poly')).toContain('поза списком')
  })
})

describe('coerceParamValue', () => {
  it('клампить число вище max', () => {
    expect(coerceParamValue(numSpec, 1000)).toBe(100)
  })
  it('клампить число нижче min', () => {
    expect(coerceParamValue(numSpec, -5)).toBe(0.01)
  })
  it('int округлює', () => {
    expect(coerceParamValue(intSpec, 3.7)).toBe(4)
  })
  it('невалідний select → default', () => {
    expect(coerceParamValue(selectSpec, 'poly')).toBe('rbf')
  })
  it('нечислове → default', () => {
    expect(coerceParamValue(numSpec, 'xyz')).toBe(1)
  })
  it('noneable + null → null', () => {
    expect(coerceParamValue(noneableSpec, null)).toBeNull()
  })
})
