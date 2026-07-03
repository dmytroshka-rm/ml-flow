/** Форматує число до 3 значущих цифр (для метрик і бейджів). */
export function formatMetric(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return Number(value.toPrecision(3)).toString()
}
