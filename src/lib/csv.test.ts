import { describe, it, expect } from 'vitest'
import {
  parseCsv,
  parseNumberStrict,
  analyzeCsv,
  buildCsvDataset,
  type CsvBuildConfig,
} from './csv'

describe('parseCsv (RFC-4180)', () => {
  it('базовий парс + заголовок', () => {
    const { rows } = parseCsv('a,b,c\n1,2,3\n4,5,6')
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
      ['4', '5', '6'],
    ])
  })

  it('кома всередині лапок', () => {
    const { rows } = parseCsv('name,val\n"Kyiv, UA",10')
    expect(rows[1]).toEqual(['Kyiv, UA', '10'])
  })

  it('перенос рядка всередині лапок', () => {
    const { rows } = parseCsv('a,b\n"line1\nline2",x')
    expect(rows).toHaveLength(2)
    expect(rows[1]![0]).toBe('line1\nline2')
  })

  it('екрановані лапки ""', () => {
    const { rows } = parseCsv('a\n"say ""hi"""')
    expect(rows[1]![0]).toBe('say "hi"')
  })

  it('CRLF і останній рядок без переносу', () => {
    const { rows } = parseCsv('a,b\r\n1,2\r\n3,4')
    expect(rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ])
  })

  it('strip BOM', () => {
    const { rows } = parseCsv('﻿a,b\n1,2')
    expect(rows[0]).toEqual(['a', 'b'])
  })

  it('незакрита лапка → throw', () => {
    expect(() => parseCsv('a,b\n"open,2')).toThrow(/Незакрита/)
  })

  it('порожні рядки викидаються', () => {
    const { rows } = parseCsv('a,b\n1,2\n\n3,4\n')
    expect(rows).toHaveLength(3)
  })
})

describe('parseNumberStrict', () => {
  it('число / порожнє / частковий парс', () => {
    expect(parseNumberStrict(' 12.5 ')).toBe(12.5)
    expect(parseNumberStrict('')).toBeNull()
    expect(parseNumberStrict('12abc')).toBeNull() // не parseFloat
    expect(parseNumberStrict('Infinity')).toBeNull()
  })
})

describe('analyzeCsv', () => {
  it('визначає числові/категоріальні колонки', () => {
    const a = analyzeCsv(parseCsv('x,cat,y\n1,a,10\n2,b,20\n3,a,30'), true)
    expect(a.columns[0]!.numeric).toBe(true)
    expect(a.columns[1]!.numeric).toBe(false)
    expect(a.columns[1]!.uniqueCount).toBe(2)
    expect(a.nRows).toBe(3)
  })

  it('неоднакова довжина рядків → throw', () => {
    expect(() => analyzeCsv(parseCsv('a,b\n1,2,3'), true)).toThrow(/колонок/)
  })

  it('без заголовка → col_1..n', () => {
    const a = analyzeCsv(parseCsv('1,2\n3,4'), false)
    expect(a.header).toEqual(['col_1', 'col_2'])
    expect(a.nRows).toBe(2)
  })
})

describe('buildCsvDataset', () => {
  const numericConfig = (targetIndex: number, task: 'classification' | 'regression'): CsvBuildConfig => ({
    targetIndex,
    task,
    encodings: {},
  })

  it('числові ознаки + класифікація (LabelEncode цілі)', () => {
    const a = analyzeCsv(parseCsv('x1,x2,label\n1,2,cat\n3,4,dog\n5,6,cat'), true)
    const r = buildCsvDataset(a, numericConfig(2, 'classification'))
    expect(r.nFeatures).toBe(2)
    expect(r.nRows).toBe(3)
    expect(Array.from(r.y)).toEqual([0, 1, 0]) // cat=0, dog=1 (sorted)
    expect(r.targetClasses).toEqual(['cat', 'dog'])
    expect(Array.from(r.x)).toEqual([1, 2, 3, 4, 5, 6]) // row-major
  })

  it('регресія — числова ціль', () => {
    const a = analyzeCsv(parseCsv('x,y\n1,10\n2,20'), true)
    const r = buildCsvDataset(a, numericConfig(1, 'regression'))
    expect(Array.from(r.y)).toEqual([10, 20])
    expect(r.nFeatures).toBe(1)
  })

  it('one-hot категоріальної ознаки', () => {
    const a = analyzeCsv(parseCsv('color,y\nred,1\ngreen,0\nred,1'), true)
    const r = buildCsvDataset(a, { targetIndex: 1, task: 'classification', encodings: { 0: 'onehot' } })
    // 2 категорії → 2 one-hot стовпці
    expect(r.nFeatures).toBe(2)
    expect(r.featureNames).toEqual(['color=green', 'color=red'])
  })

  it('нечислова ціль для регресії → throw', () => {
    const a = analyzeCsv(parseCsv('x,y\n1,cat\n2,dog'), true)
    expect(() => buildCsvDataset(a, numericConfig(1, 'regression'))).toThrow(/не число/)
  })

  it('один клас → throw', () => {
    const a = analyzeCsv(parseCsv('x,y\n1,a\n2,a'), true)
    expect(() => buildCsvDataset(a, numericConfig(1, 'classification'))).toThrow(/≥2 класи/)
  })

  it('порожня числова ознака → throw', () => {
    const a = analyzeCsv(parseCsv('x,y\n1,dog\n,cat'), true)
    expect(() => buildCsvDataset(a, numericConfig(1, 'classification'))).toThrow(/порожньо|число/)
  })
})
