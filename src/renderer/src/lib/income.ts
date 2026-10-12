import { CASH_TYPE_IDS, type Data, type Income } from '@shared/types'
import { creditCards } from './accounts'
import { monthlyBillsTotal } from './bills'
import { dayInMonth, daysUntil, monthKey } from './dates'
import { monthlyAverage, monthProgress, monthTotal } from './expenses'
import { parseDate, toIso, todayIso } from './format'

const DAYS_PER_MONTH = 30.44

export const expectedIncome = (data: Data): Income[] =>
  data.income.filter((i) => i.status === 'expected').sort((a, b) => a.date.localeCompare(b.date))

export const receivedIncome = (data: Data): Income[] =>
  data.income.filter((i) => i.status === 'received').sort((a, b) => b.date.localeCompare(a.date))

/** Spendable cash: chequing, savings and cash, minus what's owed on credit cards. */
export function availableCash(data: Data): number {
  const cash = data.accounts.filter((a) => CASH_TYPE_IDS.includes(a.typeId)).reduce((s, a) => s + a.balance, 0)
  // A card with a credit (negative balance) adds to this, because it pays for your next purchases
  const cards = creditCards(data).reduce((s, c) => s + c.balance, 0)
  return cash - cards
}

export function addMonthsIso(iso: string, months: number): string {
  const d = parseDate(iso)
  return toIso(dayInMonth(d.getFullYear(), d.getMonth() + months, d.getDate()))
}

/**
 * Mark expected income as received. If it repeats (e.g. OSAP each term),
 * the next one is scheduled automatically.
 */
export function markReceived(data: Data, id: string, actual: { amount: number; date: string; accountId?: string }): Data {
  const item = data.income.find((i) => i.id === id)
  if (!item) return data
  const received: Income = {
    ...item,
    amount: actual.amount,
    date: actual.date,
    status: 'received',
    repeatMonths: undefined,
    accountId: actual.accountId
  }
  const next: Income[] = item.repeatMonths
    ? [{ ...item, id: crypto.randomUUID(), date: addMonthsIso(item.date, item.repeatMonths), status: 'expected' }]
    : []
  return depositTo(
    { ...data, income: [...data.income.map((i) => (i.id === id ? received : i)), ...next] },
    actual.accountId,
    actual.amount
  )
}

/** Add an amount to an account's balance (used when income is deposited). */
export function depositTo(data: Data, accountId: string | undefined, amount: number): Data {
  if (!accountId) return data
  return {
    ...data,
    accounts: data.accounts.map((a) =>
      a.id === accountId ? { ...a, balance: Math.round((a.balance + amount) * 100) / 100, updatedAt: todayIso() } : a
    )
  }
}

export const RUNWAY_HORIZON_DAYS = 365

export interface IncomeEvent {
  income: Income
  date: Date
  days: number
}

export interface Runway {
  available: number
  /** Usual monthly spending from your expenses, not counting bills. */
  monthlySpending: number
  monthlyBills: number
  /** Where the spending number comes from. */
  basis: 'history' | 'this-month' | 'bills-only'
  /** True when nothing is going out, so there's nothing to work out. */
  noSpending: boolean
  /** The day money runs out, counting income on the way. Null if it lasts the whole year. */
  runOut: Date | null
  /** Expected income in the next year, with repeating payments listed one by one. */
  incomes: IncomeEvent[]
  /** The first expected payment the money doesn't reach */
  gap?: IncomeEvent & {
    shortfall: number
    /** What you can spend per month (beyond bills) and still reach that payment */
    safeMonthlySpending: number
  }
}

/** Expected income in the next year. Repeating payments are listed one by one; late ones are left out. */
export function incomeEvents(data: Data, today: Date = new Date()): IncomeEvent[] {
  const events: IncomeEvent[] = []
  for (const income of expectedIncome(data)) {
    let iso = income.date
    for (let n = 0; n < 24; n++) {
      const date = parseDate(iso)
      const days = daysUntil(date, today)
      if (days > RUNWAY_HORIZON_DAYS) break
      if (days >= 0) events.push({ income, date, days })
      if (!income.repeatMonths) break
      iso = addMonthsIso(income.date, income.repeatMonths * (n + 1))
    }
  }
  return events.sort((a, b) => a.days - b.days)
}

/**
 * Goes day by day through the next year. Usual spending and bills go out a little
 * each day, and expected income comes in on its date. Finds when money runs out
 * and the first payment it doesn't reach.
 */
export function runway(data: Data, today: Date = new Date()): Runway | null {
  if (!data.accounts.some((a) => CASH_TYPE_IDS.includes(a.typeId))) return null

  const month = monthKey(today)
  let monthlySpending = monthlyAverage(data, month)
  let basis: Runway['basis'] = 'history'
  if (monthlySpending === null) {
    // No full month yet, so use this month's spending once about a week has passed
    const progress = monthProgress(month, today)
    const spent = monthTotal(data, month)
    if (spent > 0 && progress >= 0.25) {
      monthlySpending = spent / progress
      basis = 'this-month'
    } else {
      monthlySpending = 0
      basis = 'bills-only'
    }
  }

  // Planned investment contributions leave spendable cash just like bills
  const monthlyBills =
    monthlyBillsTotal(data) + data.investments.reduce((s, i) => s + (i.plan?.amount ?? 0), 0)
  const dailyBurn = (monthlySpending + monthlyBills) / DAYS_PER_MONTH
  const available = availableCash(data)
  const incomes = incomeEvents(data, today)
  const dateIn = (days: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days)

  if (dailyBurn <= 0) {
    return { available, monthlySpending, monthlyBills, basis, noSpending: true, runOut: null, incomes }
  }

  // Money left at the end of each day
  let balance = available
  let runOutDay: number | null = available < 0 ? 0 : null
  for (let day = 1; day <= RUNWAY_HORIZON_DAYS && runOutDay === null; day++) {
    for (const e of incomes) if (e.days === day) balance += e.income.amount
    balance -= dailyBurn
    if (balance < 0) runOutDay = day
  }

  let gap: Runway['gap']
  if (runOutDay !== null) {
    const missed = incomes.find((e) => e.days > runOutDay!)
    if (missed) {
      const incomeBefore = incomes.filter((e) => e.days < missed.days).reduce((s, e) => s + e.income.amount, 0)
      const needed = dailyBurn * missed.days
      const months = Math.max(missed.days, 1) / DAYS_PER_MONTH
      gap = {
        ...missed,
        shortfall: Math.max(0, needed - available - incomeBefore),
        safeMonthlySpending: Math.max(0, (available + incomeBefore - monthlyBills * months) / months)
      }
    }
  }

  return {
    available,
    monthlySpending,
    monthlyBills,
    basis,
    noSpending: false,
    runOut: runOutDay === null ? null : dateIn(runOutDay),
    incomes,
    gap
  }
}
