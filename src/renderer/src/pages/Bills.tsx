import { useState, type FormEvent } from 'react'
import { BILL_KINDS, type Bill, type BillKind } from '@shared/types'
import { Icon } from '@/components/Icon'
import { DeleteButton, EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { billPaidIn, payBill, payingAccounts } from '@/lib/accounts'
import { lastBillAccount, monthlyBillsTotal, upcomingBills } from '@/lib/bills'
import { dueLabel, dueTone, monthKey, shortDate } from '@/lib/dates'
import { formatDate, money, moneyRound, ordinal, parseAmount, todayIso } from '@/lib/format'
import { newId, useStore } from '@/store'

export function Bills() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Bill | 'new' | null>(null)
  const [paying, setPaying] = useState<Bill | null>(null)
  const upcoming = upcomingBills(data)
  const total = monthlyBillsTotal(data)
  const dueThisWeek = upcoming.filter((u) => u.days <= 7)

  return (
    <div className="page">
      <PageHeader
        title="Bills"
        subtitle="Rent, utilities and subscriptions that repeat every month."
        action={
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            Add bill
          </button>
        }
      />

      {data.bills.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="receipt"
            title="No bills yet"
            action={
              <button className="btn primary" onClick={() => setEditing('new')}>
                Add your first bill
              </button>
            }
          >
            Add rent, hydro, your phone plan or Netflix so you always know what's coming.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Every month</div>
              <div className="stat-value">{moneyRound(total)}</div>
              <div className="stat-note">
                {data.bills.length} {data.bills.length === 1 ? 'bill' : 'bills'}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Due in the next 7 days</div>
              <div className="stat-value">{moneyRound(dueThisWeek.reduce((s, u) => s + u.bill.amount, 0))}</div>
              <div className="stat-note">
                {dueThisWeek.length} {dueThisWeek.length === 1 ? 'bill' : 'bills'}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Next up</div>
              <div className="stat-value" style={{ fontSize: 20, marginTop: 10 }}>
                {upcoming[0].bill.name}
              </div>
              <div className="stat-note">
                {shortDate(upcoming[0].date)} · {money(upcoming[0].bill.amount)}
              </div>
            </div>
          </div>

          <div className="section-title">
            <h2>By next due date</h2>
          </div>
          <div className="card flush">
            {upcoming.map(({ bill, date, days }) => {
              const tone = dueTone(days)
              const paid = billPaidIn(data, bill.id, monthKey())
              return (
                <div className="list-row" key={bill.id}>
                  <div className="grow">
                    <h3>{bill.name}</h3>
                    <p className="subtle">
                      {bill.kind} · on the {ordinal(bill.dueDay)}
                      {!paid && ` · next ${shortDate(date)}`}
                    </p>
                  </div>
                  {paid ? (
                    <span className="badge positive">
                      <Icon name="check" size={13} />
                      Paid {formatDate(paid.date).replace(/, \d{4}$/, '')}
                    </span>
                  ) : tone ? (
                    <span className={`badge ${tone}`}>{dueLabel(days)}</span>
                  ) : null}
                  <span className="num" style={{ minWidth: 90, textAlign: 'right' }}>
                    {money(bill.amount)}
                  </span>
                  {!paid && (
                    <button className="btn" onClick={() => setPaying(bill)}>
                      Mark paid
                    </button>
                  )}
                  <div className="actions">
                    <button className="icon-btn" aria-label={`Edit ${bill.name}`} onClick={() => setEditing(bill)}>
                      <Icon name="pencil" size={16} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {editing && <BillForm bill={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {paying && <PayBillForm bill={paying} onClose={() => setPaying(null)} />}
    </div>
  )
}

function PayBillForm({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { data, update } = useStore()
  const paying = payingAccounts(data)
  const [amount, setAmount] = useState(bill.amount.toFixed(2))
  const [date, setDate] = useState(todayIso())
  // Use the same account as last time this bill was paid
  const [accountId, setAccountId] = useState(lastBillAccount(data, bill.id) ?? '')
  const value = parseAmount(amount)
  const valid = !Number.isNaN(value) && value > 0 && date !== ''

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    update((d) => payBill(d, bill.id, { amount: value, date, accountId: accountId || undefined }))
    onClose()
  }

  return (
    <Modal title={`Pay ${bill.name}`} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="form-row">
          <Field label="Amount paid">
            <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Paid with" hint="On a card, you'll owe more. From a bank account, the balance goes down.">
          <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Don't change any balance</option>
            {paying.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Mark paid
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function BillForm({ bill, onClose }: { bill?: Bill; onClose: () => void }) {
  const { update } = useStore()
  const [name, setName] = useState(bill?.name ?? '')
  const [amount, setAmount] = useState(bill ? String(bill.amount) : '')
  const [dueDay, setDueDay] = useState(bill ? String(bill.dueDay) : '')
  const [kind, setKind] = useState<BillKind>(bill?.kind ?? 'Housing')
  const parsedAmount = parseAmount(amount)
  const day = Number(dueDay)
  const valid =
    name.trim() !== '' && !Number.isNaN(parsedAmount) && parsedAmount >= 0 && Number.isInteger(day) && day >= 1 && day <= 31

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const saved: Bill = { id: bill?.id ?? newId(), name: name.trim(), amount: parsedAmount, dueDay: day, kind }
    update((d) => ({
      ...d,
      bills: bill ? d.bills.map((b) => (b.id === bill.id ? saved : b)) : [...d.bills, saved]
    }))
    onClose()
  }

  function remove() {
    update((d) => ({ ...d, bills: d.bills.filter((b) => b.id !== bill!.id) }))
    onClose()
  }

  return (
    <Modal title={bill ? 'Edit bill' : 'Add bill'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rent" autoFocus />
        </Field>
        <Field label="Kind">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as BillKind)}>
            {BILL_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <div className="form-row">
          <Field label="Amount">
            <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </Field>
          <Field label="Due day" hint="Day of the month, 1–31">
            <input className="input num" inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value)} placeholder="e.g. 1" />
          </Field>
        </div>
        <div className="form-actions">
          {bill && <DeleteButton onConfirm={remove} />}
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
