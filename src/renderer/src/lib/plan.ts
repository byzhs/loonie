import type { Data } from '@shared/types'
import { monthKeyOf, planDate } from '@shared/investments'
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
  /** Spendable cash now: chequing, savings and cash, minus card balances */
  available: number
  income: PlanLine[]
  incomeTotal: number
  bills: PlanLine[]
  billsTotal: number
  /** Planned investment contributions */
  investing: PlanLine[]
  investingTotal: number
  /** What's left for everyday spending after bills, counting expected income */
  left: number
  perWeek: number
  perMonth: number
  /** Usual everyday spending over the period, if there's enough history to tell */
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
 * Money left for everyday spending between today and `end` (not including the
 * end date itself, so the payment you're waiting for isn't counted).
 */
export function plan(data: Data, end: Date, today: Date = new Date()): Plan {
  const start = startOfDay(today)
  const stop = startOfDay(end)
  const days = Math.max(0, daysUntil(stop, start))

  // Every bill due date in the window
  const billItems: { label: string; amount: number }[] = []
  for (const bill of data.bills) {
    for (let k = 0; ; k++) {
      const date = dayInMonth(start.getFullYear(), start.getMonth() + k, bill.dueDay)
      if (date >= stop) break
      if (date >= start) billItems.push({ label: bill.name, amount: bill.amount })
    }
  }

  const incomeItems = incomeEvents(data, today)
    .filter((e) => e.date < stop)
    .map((e) => ({ label: e.income.source, amount: e.income.amount }))

  // Planned investment contributions; this month's counts until it's confirmed or skipped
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

/** Quick choices: the next payment from each income source, end of month, 3 and 6 months. */
export function planPeriods(data: Data, today: Date = new Date()): PlanPeriod[] {
  const periods: PlanPeriod[] = []
  const seen = new Set<string>()
  for (const e of incomeEvents(data, today)) {
    if (e.days === 0 || seen.has(e.income.source)) continue
    seen.add(e.income.source)
    periods.push({ id: `next-${e.income.source}`, label: `Next ${e.income.source}`, end: e.date })
  }
  // OSAP is the big one for students, so it comes first (and is the default)
  periods.sort((a, b) => Number(b.id === 'next-OSAP') - Number(a.id === 'next-OSAP'))
  const t = startOfDay(today)
  periods.push(
    { id: 'month-end', label: 'End of month', end: new Date(t.getFullYear(), t.getMonth() + 1, 1) },
    { id: '3m', label: '3 months', end: new Date(t.getFullYear(), t.getMonth() + 3, t.getDate()) },
    { id: '6m', label: '6 months', end: new Date(t.getFullYear(), t.getMonth() + 6, t.getDate()) }
  )
  return periods
}
