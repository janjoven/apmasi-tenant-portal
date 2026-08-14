const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const pesoCompact = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatCurrency(value: number) {
  return peso.format(value ?? 0)
}

/** For stat tiles — keeps large totals from overflowing narrow mobile tiles. */
export function formatCurrencyCompact(value: number) {
  return (value ?? 0) >= 100_000 ? pesoCompact.format(value) : peso.format(value)
}

/**
 * ERPNext returns 'YYYY-MM-DD' for Date fields and 'YYYY-MM-DD HH:mm:ss' for
 * Datetime fields (e.g. Announcement.publish_date). Parse as local, not UTC —
 * `new Date('2026-08-09')` would be treated as UTC midnight and can shift a day.
 */
function parseDate(iso: string) {
  const [y, m, d] = iso.split(' ')[0].split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  const date = parseDate(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateShort(iso: string | null | undefined) {
  if (!iso) return '—'
  return parseDate(iso).toLocaleDateString('en-PH', { day: 'numeric', month: 'short' })
}

export function formatMonthGroup(iso: string) {
  return parseDate(iso).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })
}

/** Positive = overdue by N days, negative = due in N days. */
export function daysFromToday(iso: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = parseDate(iso)
  return Math.round((today.getTime() - target.getTime()) / 86_400_000)
}

export function relativeDueLabel(iso: string) {
  const diff = daysFromToday(iso)
  if (diff === 0) return 'Due today'
  if (diff > 0) return `${diff} day${diff === 1 ? '' : 's'} overdue`
  const inDays = Math.abs(diff)
  return `Due in ${inDays} day${inDays === 1 ? '' : 's'}`
}
