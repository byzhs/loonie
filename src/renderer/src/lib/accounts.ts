import { CASH_TYPE_IDS, type Account, type AccountType, type Data } from '@shared/types'
import { setBalance } from './investments'

export function typeOf(data: Data, account: Account): AccountType | undefined {
  return data.accountTypes.find((t) => t.id === account.typeId)
}

export function isLiability(data: Data, account: Account): boolean {
  return typeOf(data, account)?.kind === 'liability'
}

export function totals(data: Data): { assets: number; debts: number; netWorth: number } {
  let assets = 0
  let debts = 0
  for (const a of data.accounts) {
    if (isLiability(data, a)) debts += a.balance
    else assets += a.balance
  }
  return { assets, debts, netWorth: assets - debts }
}

/** Groups accounts by type. Types with no accounts are left out. */
export function groupByType(data: Data): { type: AccountType; accounts: Account[]; total: number }[] {
  return data.accountTypes
    .map((type) => {
      const accounts = data.accounts.filter((a) => a.typeId === type.id)
      return { type, accounts, total: accounts.reduce((sum, a) => sum + a.balance, 0) }
    })
    .filter((g) => g.accounts.length > 0)
}

export const creditCards = (data: Data): Account[] =>
  data.accounts.filter((a) => a.typeId === 'credit')

/** How much of the card limit is used, from 0 to 1. Null if there's no limit. */
export function utilization(card: Account): number | null {
  if (!card.creditLimit) return null
  return Math.max(0, card.balance) / card.creditLimit
}

/**
 * Records a credit card payment.
 * The card balance goes down, and the money comes out of the account you paid from.
 * Paying more than you owe leaves a negative balance, which is a credit.
 */
export function recordCardPayment(
  data: Data,
  cardId: string,
  payment: { amount: number; date: string; fromAccountId?: string }
): Data {
  const card = data.accounts.find((a) => a.id === cardId)
  if (!card) return data
  let next: Data = {
    ...data,
    cardPayments: [...data.cardPayments, { id: crypto.randomUUID(), cardId, ...payment }]
  }
  next = setBalance(next, cardId, card.balance - payment.amount)
  const from = payment.fromAccountId && next.accounts.find((a) => a.id === payment.fromAccountId)
  if (from) next = setBalance(next, from.id, from.balance - payment.amount)
  return next
}

/** Removes a card payment and puts both balances back the way they were. */
export function undoCardPayment(data: Data, paymentId: string): Data {
  const p = data.cardPayments.find((x) => x.id === paymentId)
  if (!p) return data
  let next: Data = { ...data, cardPayments: data.cardPayments.filter((x) => x.id !== paymentId) }
  const card = next.accounts.find((a) => a.id === p.cardId)
  if (card) next = setBalance(next, card.id, card.balance + p.amount)
  const from = p.fromAccountId && next.accounts.find((a) => a.id === p.fromAccountId)
  if (from) next = setBalance(next, from.id, from.balance + p.amount)
  return next
}

export const lastCardPayment = (data: Data, cardId: string) =>
  data.cardPayments.filter((p) => p.cardId === cardId).sort((a, b) => b.date.localeCompare(a.date))[0]

/** Marks a bill as paid and takes the money from the account or card you used. */
export function payBill(
  data: Data,
  billId: string,
  payment: { amount: number; date: string; accountId?: string }
): Data {
  const next: Data = { ...data, billPayments: [...data.billPayments, { id: crypto.randomUUID(), billId, ...payment }] }
  return chargeAccount(next, payment.accountId, payment.amount)
}

/** Removes a bill payment and gives the money back to the account. */
export function undoBillPayment(data: Data, paymentId: string): Data {
  const p = data.billPayments.find((x) => x.id === paymentId)
  if (!p) return data
  return chargeAccount({ ...data, billPayments: data.billPayments.filter((x) => x.id !== paymentId) }, p.accountId, -p.amount)
}

/** The payment for a bill in a given month (like 2026-10), if it's been marked paid. */
export const billPaidIn = (data: Data, billId: string, month: string) =>
  data.billPayments.find((p) => p.billId === billId && p.date.startsWith(month))

/**
 * Charges a purchase to an account.
 * On a credit card the balance goes up, because you owe more.
 * On chequing, savings or cash the balance goes down.
 * Use a negative amount to undo it, for example when an expense is deleted.
 */
export function chargeAccount(data: Data, accountId: string | undefined, amount: number): Data {
  const account = accountId && data.accounts.find((a) => a.id === accountId)
  if (!account) return data
  const change = isLiability(data, account) ? amount : -amount
  return setBalance(data, account.id, account.balance + change)
}

/** Accounts you can pay with: chequing, savings, cash and credit cards. */
export function payingAccounts(data: Data): Account[] {
  return data.accounts.filter((a) => CASH_TYPE_IDS.includes(a.typeId) || a.typeId === 'credit')
}

/** Under 30% is healthy, up to 70% is worth watching, above that is high. */
export function utilizationTone(ratio: number): 'positive' | 'warning' | 'negative' {
  if (ratio < 0.3) return 'positive'
  if (ratio <= 0.7) return 'warning'
  return 'negative'
}
