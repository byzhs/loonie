import type { PageId } from '@/App'
import type { Data } from '@shared/types'
import { creditCards, utilization } from './accounts'
import { daysUntil, dueLabel, monthKey, nextOccurrence, shortDate } from './dates'
import { categoryStats, monthlyAverage, monthProgress, monthTotal } from './expenses'
import { money, moneyRound, parseDate, percent } from './format'
import { goalStatus, perMonth } from './goals'
import { expectedIncome, runway } from './income'

export interface Suggestion {
  id: string
  tone: 'negative' | 'warning' | 'positive'
  title: string
  body: string
  page: PageId
}

const STALE_DAYS = 45
const rank = { negative: 0, warning: 1, positive: 2 }

/** Plain-language tips from the user's own data, most urgent first. */
export function suggestions(data: Data, today: Date = new Date()): Suggestion[] {
  const tips: Suggestion[] = []
  const month = monthKey(today)

  for (const card of creditCards(data)) {
    // Payment coming up
    if (card.balance > 0 && card.dueDay) {
      const days = daysUntil(nextOccurrence(card.dueDay, today), today)
      if (days <= 3) {
        tips.push({
          id: `due-${card.id}`,
          tone: 'negative',
          title: `${card.name}: ${dueLabel(days).toLowerCase()}`,
          body: `Pay at least the minimum on ${money(card.balance)} to avoid interest and late fees.`,
          page: 'cards'
        })
      }
    }
    // High utilization
    const ratio = utilization(card)
    if (ratio !== null && ratio > 0.3) {
      const payDown = card.balance - card.creditLimit! * 0.3
      tips.push({
        id: `util-${card.id}`,
        tone: ratio > 0.7 ? 'negative' : 'warning',
        title: `${card.name} is at ${percent(ratio)} utilization`,
        body: `Paying down ${moneyRound(payDown)} brings it under 30%, which helps your credit score.`,
        page: 'cards'
      })
    }
  }

  // Categories already above their usual full-month spending
  for (const { category, total, average } of categoryStats(data, month)) {
    if (average !== null && average >= 20 && total > average * 1.1 && total - average >= 25) {
      tips.push({
        id: `cat-${category.id}`,
        tone: 'warning',
        title: `${category.name} is above average`,
        body: `${moneyRound(total)} so far this month, compared with your usual ${moneyRound(average)}.`,
        page: 'expenses'
      })
    }
  }

  // Overall spending pace
  const average = monthlyAverage(data, month)
  if (average !== null && average > 0) {
    const expected = average * monthProgress(month, today)
    const spent = monthTotal(data, month)
    if (spent > expected * 1.2 && spent - expected >= 50) {
      tips.push({
        id: 'pace-high',
        tone: 'warning',
        title: 'Spending is running ahead of usual',
        body: `${moneyRound(spent)} so far. By this point you'd normally be around ${moneyRound(expected)}.`,
        page: 'expenses'
      })
    } else if (today.getDate() >= 10 && spent < expected * 0.85) {
      tips.push({
        id: 'pace-low',
        tone: 'positive',
        title: 'Spending is below your usual pace',
        body: `${moneyRound(expected - spent)} under where you'd normally be. A good month to top up a goal.`,
        page: 'expenses'
      })
    }
  }

  // Goals
  for (const goal of data.goals) {
    const status = goalStatus(goal, today)
    if (status === 'behind') {
      tips.push({
        id: `goal-${goal.id}`,
        tone: 'warning',
        title: `${goal.name} is falling behind`,
        body: `Save ${moneyRound(perMonth(goal, today))} a month to still reach it by ${parseDate(goal.targetDate).toLocaleDateString('en-CA', { month: 'short', year: 'numeric' })}.`,
        page: 'goals'
      })
    } else if (status === 'overdue') {
      tips.push({
        id: `goal-${goal.id}`,
        tone: 'warning',
        title: `${goal.name} passed its target date`,
        body: `${moneyRound(goal.target - goal.saved)} to go. Pick a new date to get a fresh monthly target.`,
        page: 'goals'
      })
    }
  }

  // Will money last until the next income?
  const r = runway(data, today)
  if (r?.gap) {
    tips.push({
      id: 'runway-short',
      tone: 'negative',
      title: `Money may run out before ${r.gap.income.source} on ${shortDate(r.gap.date)}`,
      body:
        r.gap.days >= 14
          ? `Short by about ${moneyRound(r.gap.shortfall)}. Keep spending under ${moneyRound(r.gap.safeMonthlySpending)} a month on top of bills to make it.`
          : `Short by about ${moneyRound(r.gap.shortfall)}.`,
      page: 'income'
    })
  } else if (r?.runOut && daysUntil(r.runOut, today) <= 60) {
    tips.push({
      id: 'runway-soon',
      tone: 'warning',
      title: `At your usual pace, your money lasts until ${shortDate(r.runOut)}`,
      body: 'Add your next OSAP or paycheque as expected income to see if you are covered.',
      page: 'income'
    })
  }

  // Expected income whose date has passed
  for (const income of expectedIncome(data)) {
    if (daysUntil(parseDate(income.date), today) < 0) {
      tips.push({
        id: `income-${income.id}`,
        tone: 'warning',
        title: `Did your ${income.source} arrive?`,
        body: `It was expected ${shortDate(parseDate(income.date))}. Mark it received to keep your numbers right.`,
        page: 'income'
      })
    }
  }

  // Balances that haven't been updated in a while
  const stale = data.accounts.filter((a) => daysUntil(today, parseDate(a.updatedAt)) > STALE_DAYS)
  if (stale.length > 0) {
    tips.push({
      id: 'stale',
      tone: 'warning',
      title: `${stale.length} ${stale.length === 1 ? 'balance is' : 'balances are'} out of date`,
      body: `Not updated in over ${STALE_DAYS} days, so your net worth may be off. A check-in fixes this.`,
      page: 'checkin'
    })
  }

  return tips.sort((a, b) => rank[a.tone] - rank[b.tone])
}
