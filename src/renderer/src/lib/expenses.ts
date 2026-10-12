import type { Category, Data, Expense } from '@shared/types'

/** Moves a month like 2026-10 forward or back by n months. */
export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(key: string, style: 'long' | 'short' = 'long'): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  return style === 'long'
    ? d.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })
    : d.toLocaleDateString('en-CA', { month: 'short' })
}

export const expensesIn = (data: Data, key: string): Expense[] =>
  data.expenses.filter((e) => e.date.startsWith(key))

// Refunds count as negative, so they lower the total
export const sumOf = (expenses: Expense[]): number => expenses.reduce((s, e) => s + (e.refund ? -e.amount : e.amount), 0)

export const monthTotal = (data: Data, key: string): number => sumOf(expensesIn(data, key))

/**
 * The months used for the average: up to 6 full months before `key`,
 * but not before the first month you added an expense.
 */
export function averageWindow(data: Data, key: string, max = 6): string[] {
  if (data.expenses.length === 0) return []
  const first = data.expenses.reduce((min, e) => (e.date < min ? e.date : min), data.expenses[0].date).slice(0, 7)
  const months: string[] = []
  for (let k = addMonths(key, -1); k >= first && months.length < max; k = addMonths(k, -1)) months.push(k)
  return months
}

/** Average monthly spending before `key`, or null if there is no history yet. */
export function monthlyAverage(data: Data, key: string): number | null {
  const window = averageWindow(data, key)
  if (window.length === 0) return null
  return window.reduce((s, k) => s + monthTotal(data, k), 0) / window.length
}

/**
 * How far through the month we are, from 0 to 1. Past months count as finished.
 * This lets us compare this month with what you'd normally have spent by today.
 */
export function monthProgress(key: string, today: Date = new Date()): number {
  const [y, m] = key.split('-').map(Number)
  if (y !== today.getFullYear() || m !== today.getMonth() + 1) return 1
  return today.getDate() / new Date(y, m, 0).getDate()
}

export interface CategoryStat {
  category: Category
  total: number
  average: number | null
}

/** Per-category spending for the month alongside its monthly average. */
export function categoryStats(data: Data, key: string): CategoryStat[] {
  const window = averageWindow(data, key)
  const thisMonth = expensesIn(data, key)
  return data.categories
    .map((category) => {
      const total = sumOf(thisMonth.filter((e) => e.categoryId === category.id))
      const average =
        window.length === 0
          ? null
          : window.reduce(
              (s, k) => s + sumOf(expensesIn(data, k).filter((e) => e.categoryId === category.id)),
              0
            ) / window.length
      return { category, total, average }
    })
    .filter((s) => s.total > 0 || (s.average ?? 0) > 0)
    .sort((a, b) => b.total - a.total || (b.average ?? 0) - (a.average ?? 0))
}
