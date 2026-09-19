import type { Goal } from '@shared/types'
import { parseDate } from './format'

export type GoalStatus = 'done' | 'overdue' | 'behind' | 'on-track'

/** Monthly contributions left, counting the current month (minimum 1). */
export function monthsLeft(goal: Goal, today: Date = new Date()): number {
  const target = parseDate(goal.targetDate)
  const months = (target.getFullYear() - today.getFullYear()) * 12 + (target.getMonth() - today.getMonth())
  return Math.max(1, months)
}

export function remaining(goal: Goal): number {
  return Math.max(0, goal.target - goal.saved)
}

export function perMonth(goal: Goal, today: Date = new Date()): number {
  return remaining(goal) / monthsLeft(goal, today)
}

export const progress = (goal: Goal): number => (goal.target > 0 ? Math.min(1, goal.saved / goal.target) : 0)

/** Where you'd be today if saving at a steady pace from the start date to the target date. */
export function expectedSaved(goal: Goal, today: Date = new Date()): number {
  const start = parseDate(goal.createdAt).getTime()
  const end = parseDate(goal.targetDate).getTime()
  const startSaved = goal.startSaved ?? 0
  if (end <= start) return goal.target
  const elapsed = Math.min(1, Math.max(0, (today.getTime() - start) / (end - start)))
  return startSaved + (goal.target - startSaved) * elapsed
}

export function goalStatus(goal: Goal, today: Date = new Date()): GoalStatus {
  if (goal.saved >= goal.target) return 'done'
  if (parseDate(goal.targetDate) < new Date(today.getFullYear(), today.getMonth(), today.getDate())) return 'overdue'
  // Allow a little slack (5% of the target) before calling it behind
  if (goal.saved < expectedSaved(goal, today) - goal.target * 0.05) return 'behind'
  return 'on-track'
}

export const statusLabel: Record<GoalStatus, string> = {
  done: 'Reached',
  overdue: 'Past target date',
  behind: 'Behind',
  'on-track': 'On track'
}

export const statusTone: Record<GoalStatus, string> = {
  done: 'positive',
  overdue: 'negative',
  behind: 'warning',
  'on-track': ''
}
