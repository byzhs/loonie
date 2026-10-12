export type ThemeSetting = 'system' | 'light' | 'dark'

/** A kind of account. Debts like credit cards lower your net worth. */
export interface AccountType {
  id: string
  name: string
  kind: 'asset' | 'liability'
  builtIn?: boolean
}

export interface Account {
  id: string
  name: string
  typeId: string
  /** Current balance. For a credit card, this is the amount you owe. */
  balance: number
  /** Only used for credit cards. */
  creditLimit?: number
  /** Only used for credit cards. Day of the month, 1 to 31. */
  statementDay?: number
  /** Only used for credit cards. Day of the month, 1 to 31. */
  dueDay?: number
  /** Old way of saving a card payment. Now moved into `cardPayments` when the data loads. */
  lastPayment?: { amount: number; date: string }
  updatedAt: string
}

export const BILL_KINDS = [
  'Housing',
  'Utilities',
  'Phone & internet',
  'Subscription',
  'Insurance',
  'Loan',
  'Other'
] as const

export type BillKind = (typeof BILL_KINDS)[number]

export interface Bill {
  id: string
  name: string
  amount: number
  /** Day of the month, 1 to 31. */
  dueDay: number
  kind: BillKind
}

export interface Category {
  id: string
  name: string
}

export interface Expense {
  id: string
  amount: number
  categoryId: string
  /** A date like 2026-10-11. */
  date: string
  note?: string
  /** The account you paid with. Its balance changed when the expense was added. */
  accountId?: string
  /** True when money came back, like a refund. It lowers your spending instead of adding to it. */
  refund?: boolean
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  /** How much was already saved when the goal was made. Used to check if you're on track. */
  startSaved?: number
  /** A date like 2026-10-11. */
  targetDate: string
  /** A date like 2026-10-11. */
  createdAt: string
}

export interface Settings {
  theme: ThemeSetting
  launchAtLogin: boolean
  /** The month of the last finished check-in, like 2026-10. */
  lastCheckIn?: string
  /** The period picked in "Plan ahead" on the dashboard, and the date if you chose your own. */
  planPeriod?: string
  planCustomDate?: string
  /** Yearly return used for the investment estimate. 0.05 means 5%. */
  expectedReturn?: number
  /** The "Paid with" account picked last time, so quick add remembers it. */
  lastPaidWith?: string
}

export interface Data {
  version: 1
  accountTypes: AccountType[]
  accounts: Account[]
  bills: Bill[]
  categories: Category[]
  expenses: Expense[]
  income: Income[]
  goals: Goal[]
  investments: Investment[]
  contributions: Contribution[]
  valueHistory: ValueSnapshot[]
  cardPayments: CardPayment[]
  billPayments: BillPayment[]
  settings: Settings
}

/** Money you paid toward a credit card. */
export interface CardPayment {
  id: string
  cardId: string
  amount: number
  /** A date like 2026-10-11. */
  date: string
  /** The account the money came from. */
  fromAccountId?: string
}

/** A bill you marked as paid. */
export interface BillPayment {
  id: string
  billId: string
  amount: number
  /** A date like 2026-10-11. */
  date: string
  /** The account or card you paid it with. */
  accountId?: string
}

/** A monthly amount you plan to invest, with a reminder on the day. */
export interface ContributionPlan {
  amount: number
  /** Day of the month, 1 to 31. */
  day: number
  /** The cash account the money is taken from. */
  fromAccountId?: string
  /** The last month you confirmed or skipped, like 2026-10. */
  lastHandled?: string
  /** After "Later", the prompt stays hidden until this date. */
  snoozedUntil?: string
}

/**
 * An investment is linked to one account, like a TFSA.
 * The account balance is its value, so net worth counts it only once.
 */
export interface Investment {
  id: string
  accountId: string
  /** Money you had already put in before you started using Loonie. */
  startingInvested: number
  plan?: ContributionPlan
  /** A date like 2026-10-11. */
  createdAt: string
}

export interface Contribution {
  id: string
  investmentId: string
  amount: number
  /** A date like 2026-10-11. */
  date: string
  fromAccountId?: string
}

/** The value of an investment on a day, for the growth chart. */
export interface ValueSnapshot {
  investmentId: string
  /** A date like 2026-10-11. */
  date: string
  value: number
}

export const INCOME_SOURCES = ['OSAP', 'Job', 'Family', 'Scholarship', 'Other'] as const

export type IncomeSource = (typeof INCOME_SOURCES)[number]

export interface Income {
  id: string
  source: IncomeSource
  amount: number
  /** The date it arrived, or the date you expect it. */
  date: string
  status: 'received' | 'expected'
  /** For expected income. When you mark it received, the next one is added this many months later. */
  repeatMonths?: number
  note?: string
  /** The account the money went into, if you picked one. */
  accountId?: string
}

const BUILT_IN_TYPES: AccountType[] = [
  { id: 'chequing', name: 'Chequing', kind: 'asset', builtIn: true },
  { id: 'savings', name: 'Savings', kind: 'asset', builtIn: true },
  { id: 'credit', name: 'Credit card', kind: 'liability', builtIn: true },
  { id: 'tfsa', name: 'TFSA', kind: 'asset', builtIn: true },
  { id: 'rrsp', name: 'RRSP', kind: 'asset', builtIn: true },
  { id: 'investment', name: 'Other investment', kind: 'asset', builtIn: true },
  { id: 'cash', name: 'Cash', kind: 'asset', builtIn: true },
  { id: 'student-loan', name: 'Student loan', kind: 'liability', builtIn: true }
]

/** Account types that count as money you can spend. */
export const CASH_TYPE_IDS = ['chequing', 'savings', 'cash']

export function defaultData(): Data {
  return {
    version: 1,
    accountTypes: BUILT_IN_TYPES.map((t) => ({ ...t })),
    accounts: [],
    bills: [],
    categories: [
      'Groceries',
      'Dining out',
      'Transport',
      'Shopping',
      'Health',
      'Entertainment',
      'Home',
      'Other'
    ].map((name) => ({ id: name.toLowerCase().replace(/\s+/g, '-'), name })),
    expenses: [],
    income: [],
    goals: [],
    investments: [],
    contributions: [],
    valueHistory: [],
    cardPayments: [],
    billPayments: [],
    settings: { theme: 'system', launchAtLogin: false }
  }
}

/** Adds anything missing when loading a data file from an older version. */
export function normalizeData(raw: Partial<Data>): Data {
  const base = defaultData()
  const types = raw.accountTypes ?? base.accountTypes
  // New built-in types, like Student loan, are added for people who already use the app
  const missing = BUILT_IN_TYPES.filter((t) => !types.some((x) => x.id === t.id)).map((t) => ({ ...t }))

  // Card payments used to be saved only as "last payment" on the card. Move them into the list.
  const cardPayments = raw.cardPayments ?? []
  const accounts = (raw.accounts ?? []).map((a) => {
    if (!a.lastPayment) return a
    const known = cardPayments.some((p) => p.cardId === a.id && p.date === a.lastPayment!.date)
    if (!known) cardPayments.push({ id: `moved-${a.id}`, cardId: a.id, ...a.lastPayment })
    const { lastPayment: _old, ...rest } = a
    return rest
  })

  return {
    ...base,
    ...raw,
    version: 1,
    accountTypes: [...types, ...missing],
    accounts,
    cardPayments,
    settings: { ...base.settings, ...raw.settings }
  }
}
