// Shared by the main process (reminder notifications) and the app (dashboard prompts)
import type { Data, Investment } from './types'

const pad = (n: number): string => String(n).padStart(2, '0')
export const monthKeyOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const isoOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** The plan's day in a given month, clamped to the month's length. */
export function planDate(day: number, year: number, month: number): Date {
  return new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()))
}

export interface DueContribution {
  investment: Investment
  dueDate: Date
}

/** Planned contributions whose day has come this month and that haven't been confirmed, skipped or snoozed. */
export function dueContributions(data: Data, now: Date = new Date()): DueContribution[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const month = monthKeyOf(today)
  const todayIso = isoOf(today)
  return data.investments.flatMap((investment) => {
    const plan = investment.plan
    if (!plan) return []
    const dueDate = planDate(plan.day, today.getFullYear(), today.getMonth())
    if (dueDate > today || plan.lastHandled === month) return []
    if (plan.snoozedUntil && plan.snoozedUntil > todayIso) return []
    return [{ investment, dueDate }]
  })
}

export const investmentName = (data: Data, investment: Investment): string =>
  data.accounts.find((a) => a.id === investment.accountId)?.name ?? 'Investment'
