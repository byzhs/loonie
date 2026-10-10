export type ThemeSetting = 'system' | 'light' | 'dark'

/** A kind of account. Liabilities (credit cards) count against net worth. */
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
  /** Current balance. For credit cards: the amount used. */
  balance: number
  /** Credit cards only */
  creditLimit?: number
  /** Credit cards only: day of month (1-31) */
  statementDay?: number
  /** Credit cards only: day of month (1-31) */
  dueDay?: number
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
  /** Day of month (1-31) */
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
  /** YYYY-MM-DD */
  date: string
  note?: string
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  /** Amount already saved when the goal was created, for judging pace */
  startSaved?: number
  /** YYYY-MM-DD */
  targetDate: string
  /** YYYY-MM-DD */
  createdAt: string
}

export interface Settings {
  theme: ThemeSetting
  launchAtLogin: boolean
  /** YYYY-MM of the last completed monthly check-in */
  lastCheckIn?: string
  /** Dashboard "Plan ahead": the chosen period id, and the date when it's "custom" */
  planPeriod?: string
  planCustomDate?: string
  /** Investments estimate: expected yearly return, e.g. 0.05 */
  expectedReturn?: number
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
  settings: Settings
}

/** A monthly amount you plan to invest, with a reminder on the day. */
export interface ContributionPlan {
  amount: number
  /** Day of month (1-31) */
  day: number
  /** Cash account the money comes out of */
  fromAccountId?: string
  /** YYYY-MM of the last month confirmed or skipped */
  lastHandled?: string
  /** YYYY-MM-DD: "remind me later" hides the prompt until this day */
  snoozedUntil?: string
}

/**
 * Tracking on top of an account (e.g. a TFSA). The account's balance is the
 * current value, so net worth never counts the investment twice.
 */
export interface Investment {
  id: string
  accountId: string
  /** Amount already put in before tracking started */
  startingInvested: number
  plan?: ContributionPlan
  /** YYYY-MM-DD */
  createdAt: string
}

export interface Contribution {
  id: string
  investmentId: string
  amount: number
  /** YYYY-MM-DD */
  date: string
  fromAccountId?: string
}

/** The value of an investment on a day, for the growth chart. */
export interface ValueSnapshot {
  investmentId: string
  /** YYYY-MM-DD */
  date: string
  value: number
}

export const INCOME_SOURCES = ['OSAP', 'Job', 'Family', 'Scholarship', 'Other'] as const

export type IncomeSource = (typeof INCOME_SOURCES)[number]

export interface Income {
  id: string
  source: IncomeSource
  amount: number
  /** YYYY-MM-DD: when it arrived, or when it's expected */
  date: string
  status: 'received' | 'expected'
  /** Expected income only: when marked received, schedule the next one this many months later */
  repeatMonths?: number
  note?: string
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

/** Account types counted as spendable cash when working out how long money lasts. */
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
    settings: { theme: 'system', launchAtLogin: false }
  }
}

/** Fill in anything missing from an older or partial data file. */
export function normalizeData(raw: Partial<Data>): Data {
  const base = defaultData()
  const types = raw.accountTypes ?? base.accountTypes
  // Built-in types added in later versions (e.g. Student loan) appear for existing users too
  const missing = BUILT_IN_TYPES.filter((t) => !types.some((x) => x.id === t.id)).map((t) => ({ ...t }))
  return {
    ...base,
    ...raw,
    version: 1,
    accountTypes: [...types, ...missing],
    settings: { ...base.settings, ...raw.settings }
  }
}
