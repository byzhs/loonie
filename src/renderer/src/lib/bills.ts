import type { Bill, Data } from '@shared/types'
import { billPaidIn } from './accounts'
import { dayInMonth, daysUntil, monthKey, nextOccurrence } from './dates'

export interface UpcomingBill {
  bill: Bill
  date: Date
  days: number
}

/**
 * Bills sorted by their next due date.
 * If this month's bill is already marked paid, the next one is next month's.
 */
export function upcomingBills(data: Data, from: Date = new Date()): UpcomingBill[] {
  const month = monthKey(from)
  return data.bills
    .map((bill) => {
      let date = nextOccurrence(bill.dueDay, from)
      if (monthKey(date) === month && billPaidIn(data, bill.id, month)) {
        date = dayInMonth(from.getFullYear(), from.getMonth() + 1, bill.dueDay)
      }
      return { bill, date, days: daysUntil(date, from) }
    })
    .sort((a, b) => a.days - b.days)
}

export const monthlyBillsTotal = (data: Data): number =>
  data.bills.reduce((sum, b) => sum + b.amount, 0)

/** The account used the last time this bill was paid, to pick it again next time. */
export const lastBillAccount = (data: Data, billId: string): string | undefined =>
  data.billPayments.filter((p) => p.billId === billId).sort((a, b) => b.date.localeCompare(a.date))[0]?.accountId
