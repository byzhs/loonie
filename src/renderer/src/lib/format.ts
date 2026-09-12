const cad = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })
const cadRound = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  maximumFractionDigits: 0
})

/** $1,234.56 */
export const money = (n: number): string => cad.format(n)

/** $1,235 — for headline figures */
export const moneyRound = (n: number): string => cadRound.format(n)

/** Parse a user-typed amount like "1,234.50" or "$80". Returns NaN if invalid. */
export function parseAmount(value: string): number {
  const cleaned = value.replace(/[$,\s]/g, '')
  if (cleaned === '') return NaN
  return Math.round(Number(cleaned) * 100) / 100
}

export const percent =(ratio: number): string => `${Math.round(ratio * 100)}%`

/** Parse a YYYY-MM-DD string as a local date (not UTC). */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Today as YYYY-MM-DD in local time. */
export function todayIso(): string {
  return toIso(new Date())
}

export function toIso(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Oct 11, 2026 */
export function formatDate(iso: string): string {
  return parseDate(iso).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

/** 1st, 2nd, 3rd, 21st… */
export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
