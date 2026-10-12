import type { Data } from '@shared/types'
import { chargeAccount, undoBillPayment, undoCardPayment } from './accounts'

export type TxnKind = 'expense' | 'refund' | 'bill' | 'income' | 'card-payment' | 'investment'

/** One line in the combined list, like a line on a bank statement. */
export interface Txn {
  id: string
  kind: TxnKind
  /** A date like 2026-10-11. */
  date: string
  title: string
  detail?: string
  amount: number
  /** The account the money left, if known. */
  from?: string
  /** The account the money went into, if known. */
  to?: string
}

/** Moving money between your own accounts. It doesn't make you richer or poorer. */
export const isTransfer = (t: Txn): boolean => t.kind === 'card-payment' || t.kind === 'investment'

/** Every money movement Loonie knows about, newest first. */
export function allTransactions(data: Data): Txn[] {
  const name = (id?: string) => data.accounts.find((a) => a.id === id)?.name
  const txns: Txn[] = []

  for (const e of data.expenses) {
    const category = data.categories.find((c) => c.id === e.categoryId)?.name ?? 'Expense'
    txns.push({
      id: `expense:${e.id}`,
      kind: e.refund ? 'refund' : 'expense',
      date: e.date,
      title: e.refund ? `${category} refund` : category,
      detail: e.note,
      amount: e.amount,
      // A refund puts money back into the account; a purchase takes it out
      ...(e.refund ? { to: e.accountId } : { from: e.accountId })
    })
  }

  for (const p of data.billPayments) {
    const bill = data.bills.find((b) => b.id === p.billId)
    txns.push({
      id: `bill:${p.id}`,
      kind: 'bill',
      date: p.date,
      title: bill?.name ?? 'Bill',
      detail: bill?.kind,
      amount: p.amount,
      from: p.accountId
    })
  }

  for (const i of data.income) {
    if (i.status !== 'received') continue
    txns.push({ id: `income:${i.id}`, kind: 'income', date: i.date, title: i.source, detail: i.note, amount: i.amount, to: i.accountId })
  }

  for (const p of data.cardPayments) {
    txns.push({
      id: `card:${p.id}`,
      kind: 'card-payment',
      date: p.date,
      title: `Payment to ${name(p.cardId) ?? 'credit card'}`,
      amount: p.amount,
      from: p.fromAccountId,
      to: p.cardId
    })
  }

  for (const c of data.contributions) {
    const inv = data.investments.find((i) => i.id === c.investmentId)
    txns.push({
      id: `investment:${c.id}`,
      kind: 'investment',
      date: c.date,
      title: `Put into ${name(inv?.accountId) ?? 'investment'}`,
      amount: c.amount,
      from: c.fromAccountId,
      to: inv?.accountId
    })
  }

  return txns.sort((a, b) => b.date.localeCompare(a.date))
}

/**
 * How a transaction changes your money.
 * For one account: money out is negative, money in is positive.
 * For all accounts: spending is negative, income is positive, and transfers are 0.
 */
export function effect(t: Txn, accountId?: string): number {
  if (accountId) {
    if (t.from === accountId) return -t.amount
    if (t.to === accountId) return t.amount
    return 0
  }
  if (isTransfer(t)) return 0
  return t.kind === 'income' || t.kind === 'refund' ? t.amount : -t.amount
}

/** Transactions can be deleted here, except income and investing, which have their own pages. */
export const canDelete = (t: Txn): boolean => t.kind !== 'income' && t.kind !== 'investment'

/** Deletes an expense or refund and puts the account back the way it was. */
export function removeExpense(data: Data, expenseId: string): Data {
  const e = data.expenses.find((x) => x.id === expenseId)
  if (!e) return data
  const next = { ...data, expenses: data.expenses.filter((x) => x.id !== expenseId) }
  return chargeAccount(next, e.accountId, e.refund ? e.amount : -e.amount)
}

/** Deletes a transaction and puts the balances back the way they were. */
export function removeTransaction(data: Data, t: Txn): Data {
  const [type, id] = t.id.split(':')
  if (type === 'expense') return removeExpense(data, id)
  if (type === 'bill') return undoBillPayment(data, id)
  if (type === 'card') return undoCardPayment(data, id)
  return data
}
