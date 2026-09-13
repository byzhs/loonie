import type { Bill, Data } from '@shared/types'
import { daysUntil, nextOccurrence } from './dates'

export interface UpcomingBill {
  bill: Bill
  date: Date
  days: number
}

/** Bills sorted by their next due date. */
export function upcomingBills(data: Data, from: Date = new Date()): UpcomingBill[] {
  return data.bills
    .map((bill) => {
      const date = nextOccurrence(bill.dueDay, from)
      return { bill, date, days: daysUntil(date, from) }
    })
    .sort((a, b) => a.days - b.days)
}

export const monthlyBillsTotal = (data: Data): number =>
  data.bills.reduce((sum, b) => sum + b.amount, 0)
