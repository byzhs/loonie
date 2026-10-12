import type { Data } from '@shared/types'
import { monthKeyOf, planDate } from '@shared/investments'
import { billPaidIn } from './accounts'
import { dayInMonth, daysUntil } from './dates'
import { availableCash, incomeEvents, runway } from './income'

const DAYS_PER_MONTH = 30.44

export interface PlanLine {
  label: string
  count: number
  total: number
}

export interface Plan {
  end: Date
  days: number
  /** Money you can spend now: chequing, savings and cash, minus credit card balances. */
  available: number
  income: PlanLine[]
  incomeTotal: number
  bills: PlanLine[]
  billsTotal: number
  /** Planned investing in this period. */
  investing: PlanLine[]
  investingTotal: number
  /** What's left for everyday spending after bills, including income on the way. */
  left: number
  perWeek: number
  perMonth: number
  /** What you'd usually spend in this period. Null until there's enough history. */
  usualTotal: number | null
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** Group repeated items (e.g. Rent ×3) and total them. */
function group(items: { label: string; amount: number }[]): PlanLine[] {
  const lines = new Map<string, PlanLine>()
  for (const { label, amount } of items) {
    const line = lines.get(label) ?? { label, count: 0, total: 0 }
    line.count += 1
    line.total += amount
    lines.set(label, line)
  }
  return [...lines.values()].sort((a, b) => b.total - a.total)
}

/**
 * Works out the money left for everyday spending from today until `end`.
 * The end date itself is not included, so the payment you're waiting for isn't counted.
 */
export function plan(data: Data, end: Date, today: Date = new Date()): Plan {
  const start = startOfDay(today)
  const stop = startOfDay(end)
  const days = Math.max(0, daysUntil(stop, start))

  // Add every bill that's due in this period
  const billItems: { label: string; amount: number }[] = []
  for (const bill of data.bills) {
    for (let k = 0; ; k++) {
      const date = dayInMonth(start.getFullYear(), start.getMonth() + k, bill.dueDay)
      if (date >= stop) break
      // Skip this month's bill if it's already marked paid
      if (k === 0 && billPaidIn(data, bill.id, monthKeyOf(start))) continue
      if (date >= start) billItems.push({ label: bill.name, amount: bill.amount })
    }
  }

  const incomeItems = incomeEvents(data, today)
    .filter((e) => e.date < stop)
    .map((e) => ({ label: e.income.source, amount: e.income.amount }))

  // Add planned investing. This month's amount counts until you confirm or skip it.
  const investItems: { label: string; amount: number }[] = []
  for (const inv of data.investments) {
    const p = inv.plan
    if (!p) continue
    const label = data.accounts.find((a) => a.id === inv.accountId)?.name ?? 'Investment'
    for (let k = 0; ; k++) {
      const date = planDate(p.day, start.getFullYear(), start.getMonth() + k)
      if (date >= stop) break
      if (k === 0 && p.lastHandled === monthKeyOf(start)) continue
      if (date >= start || k === 0) investItems.push({ label, amount: p.amount })
    }
  }

  const available = availableCash(data)
  const income = group(incomeItems)
  const bills = group(billItems)
  const investing = group(investItems)
  const incomeTotal = income.reduce((s, l) => s + l.total, 0)
  const billsTotal = bills.reduce((s, l) => s + l.total, 0)
  const investingTotal = investing.reduce((s, l) => s + l.total, 0)
  const left = available + incomeTotal - billsTotal - investingTotal
  const r = runway(data, today)
  const usualTotal = r && r.basis !== 'bills-only' ? (r.monthlySpending * days) / DAYS_PER_MONTH : null

  return {
    end: stop,
    days,
    available,
    income,
    incomeTotal,
    bills,
    billsTotal,
    investing,
    investingTotal,
    left,
    perWeek: days > 0 ? (left / days) * 7 : left,
    perMonth: days > 0 ? (left / days) * DAYS_PER_MONTH : left,
    usualTotal
  }
}

export interface PlanPeriod {
  id: string
  label: string
  end: Date
}

/** The period buttons: next payment from each income source, end of month, 3 and 6 months. */
export function planPeriods(data: Data, today: Date = new Date()): PlanPeriod[] {
  const periods: PlanPeriod[] = []
  const seen = new Set<string>()
  for (const e of incomeEvents(data, today)) {
    if (e.days === 0 || seen.has(e.income.source)) continue
    seen.add(e.income.source)
    periods.push({ id: `next-${e.income.source}`, label: `Next ${e.income.source}`, end: e.date })
  }
  // OSAP is usually the biggest payment for students, so it goes first and is the default
  periods.sort((a, b) => Number(b.id === 'next-OSAP') - Number(a.id === 'next-OSAP'))
  const t = startOfDay(today)
  periods.push(
    { id: 'month-end', label: 'End of month', end: new Date(t.getFullYear(), t.getMonth() + 1, 1) },
    { id: '3m', label: '3 months', end: new Date(t.getFullYear(), t.getMonth() + 3, t.getDate()) },
    { id: '6m', label: '6 months', end: new Date(t.getFullYear(), t.getMonth() + 6, t.getDate()) }
  )
  return periods
}
