import { useRef, useState, type FormEvent } from 'react'
import type { Expense } from '@shared/types'
import { Icon } from '@/components/Icon'
import { EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { chargeAccount, payingAccounts } from '@/lib/accounts'
import { monthKey } from '@/lib/dates'
import { removeExpense } from '@/lib/transactions'
import {
  addMonths,
  categoryStats,
  expensesIn,
  monthLabel,
  monthlyAverage,
  monthProgress,
  monthTotal,
  sumOf
} from '@/lib/expenses'
import { formatDate, money, moneyRound, parseAmount, percent, todayIso } from '@/lib/format'
import { newId, useStore } from '@/store'

export function Expenses() {
  const { data, update } = useStore()
  const thisMonth = monthKey()
  const [month, setMonth] = useState(thisMonth)
  const [managingCategories, setManagingCategories] = useState(false)

  const expenses = expensesIn(data, month).sort((a, b) => b.date.localeCompare(a.date))
  const total = sumOf(expenses)
  const average = monthlyAverage(data, month)
  const stats = categoryStats(data, month)
  const categoryName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? 'Uncategorized'
  const accountName = (id?: string) => (id ? data.accounts.find((a) => a.id === id)?.name : undefined)

  return (
    <div className="page">
      <PageHeader
        title="Expenses"
        subtitle="Add spending as it happens. Loonie does the math."
        action={
          <button className="btn" onClick={() => setManagingCategories(true)}>
            Categories
          </button>
        }
      />

      <QuickAdd onAdded={(e) => setMonth(e.date.slice(0, 7))} />

      <div className="month-nav">
        <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          <Icon name="chevronLeft" />
        </button>
        <h2>{monthLabel(month)}</h2>
        <button
          className="icon-btn"
          aria-label="Next month"
          disabled={month >= thisMonth}
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <Icon name="chevronRight" />
        </button>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="stat-label">Spent {month === thisMonth ? 'so far this month' : `in ${monthLabel(month, 'short')}`}</div>
          <div className="stat-value">{money(total)}</div>
          <div className="stat-note">
            {average === null ? (
              'Your monthly average appears after your first full month'
            ) : (
              <>
                Monthly average {moneyRound(average)}
                {average > 0 && <Comparison value={total} expected={average * monthProgress(month)} partial={month === thisMonth} />}
              </>
            )}
          </div>
          <MonthChart month={month} onSelect={setMonth} />
        </div>

        <div className="card flush">
          <div className="card-heading">
            <h2>By category</h2>
            <span className="subtle legend">
              <span className="legend-bar" /> this month <span className="legend-tick" /> monthly avg
            </span>
          </div>
          {stats.length === 0 ? (
            <p className="subtle" style={{ padding: '0 20px 20px' }}>
              Nothing yet for this month.
            </p>
          ) : (
            stats.map(({ category, total: catTotal, average: catAvg }) => {
              const max = Math.max(...stats.map((s) => Math.max(s.total, s.average ?? 0)))
              return (
                <div className="list-row category-row" key={category.id}>
                  <div className="grow">
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <span>{category.name}</span>
                      <span className="num">
                        {money(catTotal)}
                        <span className="subtle"> · {catAvg === null ? '—' : moneyRound(catAvg)}</span>
                      </span>
                    </div>
                    <div className="category-bar">
                      <div style={{ width: `${(catTotal / max) * 100}%` }} />
                      {catAvg !== null && catAvg > 0 && (
                        <span className="avg-tick" style={{ left: `${(catAvg / max) * 100}%` }} title="Monthly average" />
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      <div className="section-title">
        <h2>Transactions</h2>
        <span className="subtle">
          {expenses.length} in {monthLabel(month, 'short')}
        </span>
      </div>
      <div className="card flush">
        {expenses.length === 0 ? (
          <EmptyState icon="bag" title="No expenses this month">
            Use the bar above to add one. It only takes a few seconds.
          </EmptyState>
        ) : (
          expenses.map((e) => (
            <div className="list-row" key={e.id}>
              <span className="subtle num" style={{ width: 96 }}>
                {formatDate(e.date).replace(/, \d{4}$/, '')}
              </span>
              <div className="grow">
                <span>{categoryName(e.categoryId)}</span>
                {e.note && <span className="subtle"> · {e.note}</span>}
              </div>
              {e.refund && <span className="badge positive">Refund</span>}
              {accountName(e.accountId) && <span className="badge">{accountName(e.accountId)}</span>}
              <span className={`num ${e.refund ? 'positive' : ''}`}>
                {e.refund ? '+' : ''}
                {money(e.amount)}
              </span>
              <div className="actions">
                <button
                  className="icon-btn"
                  aria-label="Delete expense"
                  // Deleting also puts the account back the way it was before
                  onClick={() => update((d) => removeExpense(d, e.id))}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {managingCategories && <Categories onClose={() => setManagingCategories(false)} />}
    </div>
  )
}

/** Compares spending with the average. For this month, it compares with what's normal by today. */
function Comparison({ value, expected, partial }: { value: number; expected: number; partial: boolean }) {
  const diff = (value - expected) / expected
  const title = partial ? 'Compared with your usual spending by this point in the month' : undefined
  if (Math.abs(diff) < 0.05)
    return (
      <span className="badge" style={{ marginLeft: 8 }} title={title}>
        {partial ? 'On pace' : 'About average'}
      </span>
    )
  const word = partial ? (diff > 0 ? 'over pace' : 'under pace') : diff > 0 ? 'above' : 'below'
  return (
    <span className={`badge ${diff > 0 ? 'warning' : 'positive'}`} style={{ marginLeft: 8 }} title={title}>
      {percent(Math.abs(diff))} {word}
    </span>
  )
}

function QuickAdd({ onAdded }: { onAdded: (e: Expense) => void }) {
  const { data, update } = useStore()
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? '')
  const [date, setDate] = useState(todayIso())
  const [note, setNote] = useState('')
  const paying = payingAccounts(data)
  const cards = paying.filter((a) => a.typeId === 'credit')
  const cash = paying.filter((a) => a.typeId !== 'credit')
  // Start with the account picked last time, if it still exists
  const [accountId, setAccountId] = useState(
    paying.some((a) => a.id === data.settings.lastPaidWith) ? data.settings.lastPaidWith! : ''
  )
  const [refund, setRefund] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const parsed = parseAmount(amount)
  const valid = !Number.isNaN(parsed) && parsed > 0 && categoryId !== '' && date !== ''

  function add(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const expense: Expense = {
      id: newId(),
      amount: parsed,
      categoryId,
      date,
      note: note.trim() || undefined,
      accountId: accountId || undefined,
      refund: refund || undefined
    }
    // A purchase takes money from the account; a refund puts it back
    update((d) =>
      chargeAccount(
        { ...d, expenses: [...d.expenses, expense], settings: { ...d.settings, lastPaidWith: accountId || undefined } },
        expense.accountId,
        refund ? -expense.amount : expense.amount
      )
    )
    // Keep the category and date, so adding several in a row is quick
    setAmount('')
    setNote('')
    setRefund(false)
    onAdded(expense)
    amountRef.current?.focus()
  }

  return (
    <form className="card quick-add" onSubmit={add} aria-label="Quick add expense">
      <div className="segmented" role="radiogroup" aria-label="Spent or refund">
        {[false, true].map((r) => (
          <button
            key={String(r)}
            type="button"
            role="radio"
            aria-checked={refund === r}
            className={refund === r ? 'active' : ''}
            onClick={() => setRefund(r)}
          >
            {r ? 'Refund' : 'Spent'}
          </button>
        ))}
      </div>
      <input
        ref={amountRef}
        className="input num"
        inputMode="decimal"
        placeholder="$0.00"
        aria-label="Amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <select className="input" aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        {data.categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <input
        className="input"
        type="date"
        aria-label="Date"
        value={date}
        max={todayIso()}
        onChange={(e) => setDate(e.target.value)}
      />
      <input className="input" placeholder="Note (optional)" aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
      <select className="input" aria-label="Paid with" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
        <option value="">Paid with: not set</option>
        {cards.length > 0 && (
          <optgroup label="Credit cards">
            {cards.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </optgroup>
        )}
        {cash.length > 0 && (
          <optgroup label="Bank and cash">
            {cash.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      <button type="submit" className="btn primary" disabled={!valid}>
        <Icon name="plus" size={16} />
        Add
      </button>
    </form>
  )
}

/** Last six months of spending as simple bars; the selected month is highlighted. */
function MonthChart({ month, onSelect }: { month: string; onSelect: (m: string) => void }) {
  const { data } = useStore()
  const [hover, setHover] = useState<string | null>(null)
  const current = monthKey()
  // Keep the selected month in view, ending at the current month when possible
  const end = addMonths(month, 2) > current ? current : addMonths(month, 2)
  const months = Array.from({ length: 6 }, (_, i) => addMonths(end, i - 5))
  const totals = months.map((m) => monthTotal(data, m))
  const max = Math.max(...totals, 1)

  return (
    <div className="month-chart" role="img" aria-label="Spending over the last six months">
      {months.map((m, i) => {
        const shown = hover === m || (hover === null && m === month)
        return (
          <button
            key={m}
            className={`bar-col ${m === month ? 'selected' : ''}`}
            onMouseEnter={() => setHover(m)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(m)}
            onBlur={() => setHover(null)}
            onClick={() => onSelect(m)}
            aria-label={`${monthLabel(m)}: ${money(totals[i])}`}
          >
            <span className="bar-value num" style={{ visibility: shown && totals[i] > 0 ? 'visible' : 'hidden' }}>
              {moneyRound(totals[i])}
            </span>
            <span className="bar-track">
              <span className="bar" style={{ height: `${(totals[i] / max) * 100}%` }} />
            </span>
            <span className="bar-label">{monthLabel(m, 'short')}</span>
          </button>
        )
      })}
    </div>
  )
}

function Categories({ onClose }: { onClose: () => void }) {
  const { data, update } = useStore()
  const [name, setName] = useState('')

  function add(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || data.categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return
    update((d) => ({ ...d, categories: [...d.categories, { id: newId(), name: trimmed }] }))
    setName('')
  }

  return (
    <Modal title="Categories" onClose={onClose}>
      <div className="card flush" style={{ marginBottom: 20 }}>
        {data.categories.map((c) => {
          const inUse = data.expenses.some((e) => e.categoryId === c.id)
          return (
            <div className="list-row" key={c.id} style={{ padding: '10px 16px' }}>
              <div className="grow">{c.name}</div>
              <button
                className="icon-btn"
                aria-label={`Remove ${c.name}`}
                title={inUse ? 'Used by existing expenses' : 'Remove'}
                disabled={inUse}
                onClick={() => update((d) => ({ ...d, categories: d.categories.filter((x) => x.id !== c.id) }))}
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
          )
        })}
      </div>
      <form className="form" onSubmit={add}>
        <Field label="New category">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pets" />
        </Field>
        <div className="form-actions">
          <button type="submit" className="btn" disabled={!name.trim()}>
            <Icon name="plus" size={16} />
            Add category
          </button>
        </div>
      </form>
    </Modal>
  )
}
