const DAY_MS = 24 * 60 * 60 * 1000

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

/** The given day-of-month in a specific month, clamped (e.g. the 31st in Feb → Feb 28). */
export function dayInMonth(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(day, daysInMonth(year, month)))
}

/** Next date (today or later) that falls on the given day of the month. */
export function nextOccurrence(day: number, from: Date = new Date()): Date {
  const today = startOfDay(from)
  const thisMonth = dayInMonth(today.getFullYear(), today.getMonth(), day)
  if (thisMonth >= today) return thisMonth
  return dayInMonth(today.getFullYear(), today.getMonth() + 1, day)
}

/** Whole days from today until the date (0 = today). */
export function daysUntil(date: Date, from: Date = new Date()): number {
  return Math.round((startOfDay(date).getTime() - startOfDay(from).getTime()) / DAY_MS)
}

export function dueLabel(days: number): string {
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due in ${days} days`
}

/** Tone for a due date: soon (≤7 days) is a warning, very soon (≤3 days) is urgent. */
export function dueTone(days: number): 'negative' | 'warning' | '' {
  if (days <= 3) return 'negative'
  if (days <= 7) return 'warning'
  return ''
}

export const shortDate = (d: Date): string =>
  d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

/** YYYY-MM for a date */
export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
