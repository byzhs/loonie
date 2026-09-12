import type { Account, AccountType, Data } from '@shared/types'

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

/** Account types that have at least one account, in the user's type order. */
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

/** Amount used ÷ limit, or null when no limit is set. */
export function utilization(card: Account): number | null {
  if (!card.creditLimit) return null
  return Math.max(0, card.balance) / card.creditLimit
}

/** Under 30% is healthy, up to 70% is worth watching, above that is high. */
export function utilizationTone(ratio: number): 'positive' | 'warning' | 'negative' {
  if (ratio < 0.3) return 'positive'
  if (ratio <= 0.7) return 'warning'
  return 'negative'
}
