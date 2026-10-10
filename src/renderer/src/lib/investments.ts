import type { Data, Investment } from '@shared/types'
import { isoOf, monthKeyOf, planDate } from '@shared/investments'
import { todayIso } from './format'

const round2 = (n: number): number => Math.round(n * 100) / 100

export const investmentFor = (data: Data, accountId: string): Investment | undefined =>
  data.investments.find((i) => i.accountId === accountId)

export const currentValue = (data: Data, investment: Investment): number =>
  data.accounts.find((a) => a.id === investment.accountId)?.balance ?? 0

/** Everything put in: the starting amount plus every contribution. */
export function totalInvested(data: Data, investment: Investment, upTo?: string): number {
  return (
    investment.startingInvested +
    data.contributions
      .filter((c) => c.investmentId === investment.id && (!upTo || c.date <= upTo))
      .reduce((s, c) => s + c.amount, 0)
  )
}

/** Record today's value for an account if it's tracked as an investment (one snapshot per day). */
export function recordSnapshot(data: Data, accountId: string, value: number, date: string = todayIso()): Data {
  const investment = investmentFor(data, accountId)
  if (!investment) return data
  return {
    ...data,
    valueHistory: [
      ...data.valueHistory.filter((s) => !(s.investmentId === investment.id && s.date === date)),
      { investmentId: investment.id, date, value }
    ]
  }
}

/** Set an account's balance, keeping the investment history in step. */
export function setBalance(data: Data, accountId: string, value: number, date: string = todayIso()): Data {
  const next = {
    ...data,
    accounts: data.accounts.map((a) => (a.id === accountId ? { ...a, balance: round2(value), updatedAt: todayIso() } : a))
  }
  return recordSnapshot(next, accountId, round2(value), date)
}

/** Put money in: raises the investment's value and takes it out of the account it came from. */
export function addContribution(
  data: Data,
  investment: Investment,
  c: { amount: number; date: string; fromAccountId?: string }
): Data {
  let next: Data = {
    ...data,
    contributions: [...data.contributions, { id: crypto.randomUUID(), investmentId: investment.id, ...c }]
  }
  next = setBalance(next, investment.accountId, currentValue(next, investment) + c.amount)
  const from = c.fromAccountId && next.accounts.find((a) => a.id === c.fromAccountId)
  if (from) next = setBalance(next, from.id, from.balance - c.amount)
  return next
}

function updatePlan(data: Data, investment: Investment, change: Partial<NonNullable<Investment['plan']>>): Data {
  return {
    ...data,
    investments: data.investments.map((i) =>
      i.id === investment.id && i.plan ? { ...i, plan: { ...i.plan, ...change } } : i
    )
  }
}

export function confirmPlanned(
  data: Data,
  investment: Investment,
  c: { amount: number; date: string; fromAccountId?: string }
): Data {
  return updatePlan(addContribution(data, investment, c), investment, {
    lastHandled: monthKeyOf(new Date()),
    snoozedUntil: undefined
  })
}

export const skipPlanned = (data: Data, investment: Investment): Data =>
  updatePlan(data, investment, { lastHandled: monthKeyOf(new Date()), snoozedUntil: undefined })

export function snoozePlanned(data: Data, investment: Investment): Data {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return updatePlan(data, investment, { snoozedUntil: isoOf(tomorrow) })
}

export interface HistoryPoint {
  date: string
  value: number
  invested: number
}

/** Value and amount put in at each recorded date, oldest first. */
export function history(data: Data, investment: Investment): HistoryPoint[] {
  return data.valueHistory
    .filter((s) => s.investmentId === investment.id)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => ({ date: s.date, value: s.value, invested: totalInvested(data, investment, s.date) }))
}

/** Combined history across all investments: each date uses every investment's latest known value. */
export function combinedHistory(data: Data): HistoryPoint[] {
  const dates = [...new Set(data.valueHistory.map((s) => s.date))].sort()
  return dates.map((date) => {
    let value = 0
    let invested = 0
    for (const inv of data.investments) {
      const latest = data.valueHistory
        .filter((s) => s.investmentId === inv.id && s.date <= date)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
      if (latest) {
        value += latest.value
        invested += totalInvested(data, inv, date)
      }
    }
    return { date, value, invested }
  })
}

/**
 * ESTIMATE: value at the end of each of the next `months` months, adding
 * `monthly` each month and growing at `annualReturn` (compounded monthly).
 */
export function project(start: number, monthly: number, annualReturn: number, months = 5): number[] {
  const rate = annualReturn / 12
  const values: number[] = []
  let v = start
  for (let m = 0; m < months; m++) {
    v = v * (1 + rate) + monthly
    values.push(v)
  }
  return values
}

/** Next date a plan is due (this month if not yet handled, otherwise next month). */
export function nextPlanDate(investment: Investment, today: Date = new Date()): Date | null {
  const plan = investment.plan
  if (!plan) return null
  const handled = plan.lastHandled === monthKeyOf(today)
  return planDate(plan.day, today.getFullYear(), today.getMonth() + (handled ? 1 : 0))
}
