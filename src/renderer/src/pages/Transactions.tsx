import { useState } from 'react'
import { Icon, type IconName } from '@/components/Icon'
import { EmptyState, InfoTip, PageHeader } from '@/components/ui'
import { monthKey } from '@/lib/dates'
import { addMonths, monthLabel } from '@/lib/expenses'
import { money, parseDate } from '@/lib/format'
import { allTransactions, canDelete, effect, isTransfer, removeTransaction, type Txn, type TxnKind } from '@/lib/transactions'
import { useStore } from '@/store'

const kindIcon: Record<TxnKind, IconName> = {
  expense: 'bag',
  refund: 'income',
  bill: 'receipt',
  income: 'income',
  'card-payment': 'card',
  investment: 'chart'
}

const dayLabel = (iso: string): string =>
  parseDate(iso).toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' })

/** Every purchase, bill, payment and deposit in one list, like a bank statement. */
export function Transactions() {
  const { data, update } = useStore()
  const thisMonth = monthKey()
  const [month, setMonth] = useState(thisMonth)
  const [accountId, setAccountId] = useState('')
  const name = (id?: string) => data.accounts.find((a) => a.id === id)?.name

  const txns = allTransactions(data).filter(
    (t) => t.date.startsWith(month) && (!accountId || t.from === accountId || t.to === accountId)
  )
  const moneyIn = txns.reduce((s, t) => s + Math.max(0, effect(t, accountId || undefined)), 0)
  const moneyOut = txns.reduce((s, t) => s + Math.max(0, -effect(t, accountId || undefined)), 0)
  const net = moneyIn - moneyOut

  // A plain sentence under the total, so the number is easy to understand
  const where = accountId ? ' this account' : ''
  const summary =
    Math.abs(net) < 0.005
      ? 'Money in and out are the same.'
      : net < 0
        ? accountId
          ? `${money(-net)} more went out of${where} than came in.`
          : `You spent ${money(-net)} more than came in.`
        : accountId
          ? `${money(net)} more came into${where} than went out.`
          : `${money(net)} more came in than you spent.`

  // Group by day, newest first
  const days = [...new Set(txns.map((t) => t.date))]

  function accounts(t: Txn): string | undefined {
    const from = name(t.from)
    const to = name(t.to)
    if (from && to) return `${from} → ${to}`
    return from ?? to
  }

  return (
    <div className="page">
      <PageHeader title="Transactions" subtitle="Everything that moved your money, all in one place." />

      <div className="txn-controls">
        <div className="month-nav" style={{ margin: 0 }}>
          <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            <Icon name="chevronLeft" />
          </button>
          <h2>{monthLabel(month)}</h2>
          <button className="icon-btn" aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(addMonths(month, 1))}>
            <Icon name="chevronRight" />
          </button>
        </div>
        <select className="input" aria-label="Account" value={accountId} onChange={(e) => setAccountId(e.target.value)} style={{ width: 240 }}>
          <option value="">All accounts</option>
          {data.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <div className="stat-label">
            Money in
            <InfoTip
              text={
                accountId
                  ? 'Everything that went into this account: income, refunds and payments to it.'
                  : 'Income, refunds and money you received, like from family.'
              }
            />
          </div>
          <div className="stat-value positive">+{money(moneyIn)}</div>
        </div>
        <div className="card">
          <div className="stat-label">
            Money out
            <InfoTip
              text={
                accountId
                  ? 'Everything that left this account: purchases, paid bills and payments from it.'
                  : 'Purchases and paid bills.'
              }
            />
          </div>
          <div className="stat-value">−{money(moneyOut)}</div>
        </div>
        <div className="card">
          <div className="stat-label">
            {month === thisMonth ? 'This month so far' : 'For the month'}
            <InfoTip
              text={
                accountId
                  ? 'Money in minus money out for this account.'
                  : "Money in minus money out. Paying your credit card or investing just moves money between your own accounts, so it isn't counted. The spending is counted when you buy something."
              }
            />
          </div>
          <div className={`stat-value ${net < 0 ? 'negative' : 'positive'}`}>
            {net < 0 ? '−' : '+'}
            {money(Math.abs(net))}
          </div>
          <div className="stat-note">{summary}</div>
        </div>
      </div>

      <div className="card flush" style={{ marginTop: 16 }}>
        {txns.length === 0 ? (
          <EmptyState icon="list" title="Nothing here yet">
            Expenses, paid bills, card payments, income and investing all show up here.
          </EmptyState>
        ) : (
          days.map((day) => (
            <div key={day}>
              <div className="txn-day">{dayLabel(day)}</div>
              {txns
                .filter((t) => t.date === day)
                .map((t) => {
                  const value = effect(t, accountId || undefined)
                  const transfer = !accountId && isTransfer(t)
                  return (
                    <div className="list-row" key={t.id}>
                      <span className={`tip-icon ${value > 0 ? 'positive' : 'neutral'}`}>
                        <Icon name={kindIcon[t.kind]} size={15} />
                      </span>
                      <div className="grow">
                        <span>{t.title}</span>
                        {t.detail && <span className="subtle"> · {t.detail}</span>}
                      </div>
                      {accounts(t) && <span className="badge">{accounts(t)}</span>}
                      <span className={`num txn-amount ${value > 0 ? 'positive' : ''}`}>
                        {transfer ? '' : value > 0 ? '+' : '−'}
                        {money(t.amount)}
                      </span>
                      <div className="actions">
                        {canDelete(t) && (
                          <button
                            className="icon-btn"
                            aria-label={`Delete ${t.title}`}
                            onClick={() => update((d) => removeTransaction(d, t))}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
          ))
        )}
      </div>
      <p className="subtle" style={{ marginTop: 12 }}>
        Deleting a line here also puts the account balances back. Income and investing are changed on their own pages.
      </p>
    </div>
  )
}
