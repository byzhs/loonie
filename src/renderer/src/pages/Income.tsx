import { useState, type FormEvent } from 'react'
import { CASH_TYPE_IDS, INCOME_SOURCES, type Income as IncomeEntry, type IncomeSource } from '@shared/types'
import { Icon } from '@/components/Icon'
import { DeleteButton, EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { daysUntil } from '@/lib/dates'
import { formatDate, money, moneyRound, parseAmount, parseDate, todayIso } from '@/lib/format'
import { addMonthsIso, depositTo, expectedIncome, markReceived, receivedIncome } from '@/lib/income'
import { newId, useStore } from '@/store'

const REPEAT_OPTIONS = [
  { value: 0, label: "Doesn't repeat" },
  { value: 4, label: 'Every 4 months (each term)' },
  { value: 6, label: 'Every 6 months' },
  { value: 12, label: 'Every year' },
  { value: 1, label: 'Every month' }
]

export function Income() {
  const { data, update } = useStore()
  const [editing, setEditing] = useState<IncomeEntry | 'new' | null>(null)
  const [receiving, setReceiving] = useState<IncomeEntry | null>(null)
  const expected = expectedIncome(data)
  const received = receivedIncome(data)
  const yearAgo = new Date()
  yearAgo.setFullYear(yearAgo.getFullYear() - 1)
  const lastYear = received.filter((i) => parseDate(i.date) >= yearAgo).reduce((s, i) => s + i.amount, 0)

  return (
    <div className="page">
      <PageHeader
        title="Income"
        subtitle="OSAP, a part-time job, help from family. Whenever money comes in."
        action={
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            Add income
          </button>
        }
      />

      {data.income.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="income"
            title="No income yet"
            action={
              <button className="btn primary" onClick={() => setEditing('new')}>
                Add income
              </button>
            }
          >
            Add money you've received, or your next OSAP payment as "expected" so Loonie can tell you if your money will
            last until then.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Next expected</div>
              {expected[0] ? (
                <>
                  <div className="stat-value">{moneyRound(expected[0].amount)}</div>
                  <div className="stat-note">
                    {expected[0].source} · {formatDate(expected[0].date)}
                  </div>
                </>
              ) : (
                <div className="stat-value">—</div>
              )}
            </div>
            <div className="card">
              <div className="stat-label">Last received</div>
              {received[0] ? (
                <>
                  <div className="stat-value">{moneyRound(received[0].amount)}</div>
                  <div className="stat-note">
                    {received[0].source} · {formatDate(received[0].date)}
                  </div>
                </>
              ) : (
                <div className="stat-value">—</div>
              )}
            </div>
            <div className="card">
              <div className="stat-label">Received in the last 12 months</div>
              <div className="stat-value">{moneyRound(lastYear)}</div>
            </div>
          </div>

          {expected.length > 0 && (
            <>
              <div className="section-title">
                <h2>Expected</h2>
              </div>
              <div className="card flush">
                {expected.map((item) => {
                  const days = daysUntil(parseDate(item.date))
                  return (
                    <div className="list-row" key={item.id}>
                      <div className="grow">
                        <h3>
                          {item.source}
                          {item.note && <span className="subtle"> · {item.note}</span>}
                        </h3>
                        <p className="subtle">
                          {formatDate(item.date)}
                          {item.repeatMonths ? ` · repeats every ${item.repeatMonths === 1 ? 'month' : `${item.repeatMonths} months`}` : ''}
                        </p>
                      </div>
                      {days < 0 ? (
                        <span className="badge warning">Was due {formatDate(item.date).replace(/, \d{4}$/, '')}</span>
                      ) : (
                        <span className="subtle">{days === 0 ? 'Today' : `in ${days} days`}</span>
                      )}
                      <span className="num positive" style={{ minWidth: 90, textAlign: 'right' }}>
                        +{money(item.amount)}
                      </span>
                      <button className="btn" onClick={() => setReceiving(item)}>
                        <Icon name="check" size={16} />
                        Mark received
                      </button>
                      <button className="icon-btn" aria-label={`Edit ${item.source}`} onClick={() => setEditing(item)}>
                        <Icon name="pencil" size={16} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </>
          )}

          <div className="section-title">
            <h2>Received</h2>
          </div>
          <div className="card flush">
            {received.length === 0 ? (
              <p className="subtle" style={{ padding: 20 }}>
                Nothing received yet.
              </p>
            ) : (
              received.map((item) => (
                <div className="list-row" key={item.id}>
                  <span className="subtle num" style={{ width: 110 }}>
                    {formatDate(item.date)}
                  </span>
                  <div className="grow">
                    <span>{item.source}</span>
                    {item.note && <span className="subtle"> · {item.note}</span>}
                  </div>
                  <span className="num positive">+{money(item.amount)}</span>
                  <div className="actions">
                    <button className="icon-btn" aria-label={`Edit ${item.source}`} onClick={() => setEditing(item)}>
                      <Icon name="pencil" size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {data.accounts.some((a) => a.typeId === 'student-loan') ? null : data.income.some((i) => i.source === 'OSAP') ? (
            <p className="subtle" style={{ marginTop: 16 }}>
              Tip: part of OSAP is usually a loan. Add a <strong>Student loan</strong> account on the Accounts page so your
              net worth includes what you'll repay.
            </p>
          ) : null}
        </>
      )}

      {editing && <IncomeForm income={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {receiving && (
        <ReceiveForm
          income={receiving}
          onClose={() => setReceiving(null)}
          onSave={(actual) => {
            update((d) => markReceived(d, receiving.id, actual))
            setReceiving(null)
          }}
        />
      )}
    </div>
  )
}

/** Lets you pick which account the money went into. */
function DepositSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useStore()
  const accounts = data.accounts.filter((a) => CASH_TYPE_IDS.includes(a.typeId))
  if (accounts.length === 0) return null
  return (
    <Field label="Add to account balance" hint="Optional. Updates the balance so you don't have to.">
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Don't change any balance</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function IncomeForm({
  income,
  allowDeposit = true,
  onClose
}: {
  income?: IncomeEntry
  /** Show the "add to account" option. It's off in the check-in, because balances are typed right after. */
  allowDeposit?: boolean
  onClose: () => void
}) {
  const { update } = useStore()
  const [source, setSource] = useState<IncomeSource>(income?.source ?? 'OSAP')
  const [amount, setAmount] = useState(income ? String(income.amount) : '')
  const [date, setDate] = useState(income?.date ?? todayIso())
  const [status, setStatus] = useState<IncomeEntry['status']>(income?.status ?? 'received')
  const [repeat, setRepeat] = useState(income?.repeatMonths ?? 0)
  const [note, setNote] = useState(income?.note ?? '')
  const [accountId, setAccountId] = useState('')
  const value = parseAmount(amount)
  const valid = !Number.isNaN(value) && value > 0 && date !== ''

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const saved: IncomeEntry = {
      id: income?.id ?? newId(),
      source,
      amount: value,
      date,
      status,
      repeatMonths: status === 'expected' && repeat > 0 ? repeat : undefined,
      note: note.trim() || undefined,
      // Remember where the money went, so it shows under that account in Transactions
      accountId: income ? income.accountId : status === 'received' && accountId ? accountId : undefined
    }
    update((d) => {
      const next = { ...d, income: income ? d.income.map((i) => (i.id === income.id ? saved : i)) : [...d.income, saved] }
      return !income && status === 'received' ? depositTo(next, accountId, value) : next
    })
    onClose()
  }

  function remove() {
    update((d) => ({ ...d, income: d.income.filter((i) => i.id !== income!.id) }))
    onClose()
  }

  return (
    <Modal title={income ? 'Edit income' : 'Add income'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="segmented" role="radiogroup" aria-label="Status" style={{ alignSelf: 'flex-start' }}>
          {(['received', 'expected'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              className={status === s ? 'active' : ''}
              onClick={() => setStatus(s)}
            >
              {s === 'received' ? 'Received' : 'Expected'}
            </button>
          ))}
        </div>
        <div className="form-row">
          <Field label="Source">
            <select className="input" value={source} onChange={(e) => setSource(e.target.value as IncomeSource)}>
              {INCOME_SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label={status === 'expected' ? 'Expected amount' : 'Amount'}>
            <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
          </Field>
        </div>
        <Field label={status === 'expected' ? 'Expected date' : 'Date received'}>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {status === 'expected' && (
          <Field label="Repeats">
            <select className="input" value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}>
              {REPEAT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Note">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Winter term" />
        </Field>
        {allowDeposit && !income && status === 'received' && <DepositSelect value={accountId} onChange={setAccountId} />}
        <div className="form-actions">
          {income && <DeleteButton onConfirm={remove} />}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function ReceiveForm({
  income,
  allowDeposit = true,
  onClose,
  onSave
}: {
  income: IncomeEntry
  allowDeposit?: boolean
  onClose: () => void
  onSave: (actual: { amount: number; date: string; accountId?: string }) => void
}) {
  const [amount, setAmount] = useState(String(income.amount))
  const [date, setDate] = useState(income.date > todayIso() ? todayIso() : income.date)
  const [accountId, setAccountId] = useState('')
  const value = parseAmount(amount)
  const valid = !Number.isNaN(value) && value > 0 && date !== ''

  return (
    <Modal title={`${income.source} received`} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSave({ amount: value, date, accountId: accountId || undefined })
        }}
      >
        <div className="form-row">
          <Field label="Amount received">
            <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {allowDeposit && <DepositSelect value={accountId} onChange={setAccountId} />}
        {income.repeatMonths && (
          <p className="subtle">
            The next one will be added as expected on {formatDate(addMonthsIso(income.date, income.repeatMonths))}. You
            can adjust it anytime.
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Mark received
          </button>
        </div>
      </form>
    </Modal>
  )
}
