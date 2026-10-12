import { useState, type FormEvent } from 'react'
import { CASH_TYPE_IDS, type Account } from '@shared/types'
import { Icon } from '@/components/Icon'
import { EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { creditCards, lastCardPayment, recordCardPayment, utilization, utilizationTone } from '@/lib/accounts'
import { daysUntil, dueLabel, dueTone, nextOccurrence, shortDate } from '@/lib/dates'
import { formatDate, money, moneyRound, ordinal, parseAmount, percent, todayIso } from '@/lib/format'
import { useStore } from '@/store'
import { AccountForm } from './Accounts'

export function Cards() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)
  const [paying, setPaying] = useState<Account | null>(null)
  const cards = creditCards(data)
  const used = cards.reduce((sum, c) => sum + Math.max(0, c.balance), 0)
  const limit = cards.reduce((sum, c) => sum + (c.creditLimit ?? 0), 0)
  const overall = limit > 0 ? used / limit : null

  return (
    <div className="page">
      <PageHeader
        title="Credit cards"
        subtitle="Keep utilization low and never miss a payment."
        action={
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            Add card
          </button>
        }
      />

      {cards.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="card"
            title="No credit cards yet"
            action={
              <button className="btn primary" onClick={() => setEditing('new')}>
                Add a card
              </button>
            }
          >
            Add a card with its limit and due date to track utilization and get reminders.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Total used</div>
              <div className="stat-value">{moneyRound(used)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Total limit</div>
              <div className="stat-value">{limit > 0 ? moneyRound(limit) : '—'}</div>
            </div>
            <div className="card">
              <div className="stat-label">Overall utilization</div>
              <div className={`stat-value ${overall !== null ? utilizationTone(overall) : ''}`}>
                {overall !== null ? percent(overall) : '—'}
              </div>
              <div className="stat-note">Under 30% is ideal for your credit score</div>
            </div>
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            {cards.map((card) => (
              <CardTile key={card.id} card={card} onEdit={() => setEditing(card)} onPay={() => setPaying(card)} />
            ))}
          </div>
        </>
      )}

      {editing && (
        <AccountForm
          account={editing === 'new' ? undefined : editing}
          defaultTypeId="credit"
          onClose={() => setEditing(null)}
        />
      )}
      {paying && <PaymentForm card={paying} onClose={() => setPaying(null)} />}
    </div>
  )
}

function CardTile({ card, onEdit, onPay }: { card: Account; onEdit: () => void; onPay: () => void }) {
  const ratio = utilization(card)
  const due = card.dueDay ? nextOccurrence(card.dueDay) : null
  const days = due ? daysUntil(due) : null
  const tone = days !== null && card.balance > 0 ? dueTone(days) : ''
  const hasCredit = card.balance < 0
  const { data } = useStore()
  const lastPaid = lastCardPayment(data, card.id)

  return (
    <div className="card stack" style={{ gap: 14 }}>
      <div className="row">
        <h2 className="spacer">{card.name}</h2>
        {tone && (
          <span className={`badge ${tone}`}>
            <Icon name="alert" size={13} />
            {dueLabel(days!)}
          </span>
        )}
        <button className="icon-btn" aria-label={`Edit ${card.name}`} onClick={onEdit}>
          <Icon name="pencil" size={16} />
        </button>
      </div>

      <div>
        {hasCredit ? (
          <>
            <span className="stat-value positive" style={{ fontSize: 24 }}>
              {money(-card.balance)}
            </span>
            <span className="muted"> credit</span>
            <p className="subtle">You paid more than you owed. Your next purchases use this up first.</p>
          </>
        ) : (
          <>
            <span className="stat-value" style={{ fontSize: 24 }}>
              {money(card.balance)}
            </span>
            <span className="muted num">{card.creditLimit ? ` of ${money(card.creditLimit)}` : ''}</span>
          </>
        )}
      </div>

      {ratio !== null ? (
        <div className="stack" style={{ gap: 6 }}>
          <div className={`progress ${utilizationTone(ratio)}`}>
            <div style={{ width: `${Math.min(100, ratio * 100)}%` }} />
          </div>
          <span className={`subtle ${ratio > 0.3 ? utilizationTone(ratio) : ''}`}>{percent(ratio)} used</span>
        </div>
      ) : (
        <span className="subtle">Add a credit limit to see utilization</span>
      )}

      <div className="row subtle" style={{ gap: 24, flexWrap: 'wrap' }}>
        {card.statementDay && <span>Statement on the {ordinal(card.statementDay)}</span>}
        {due && card.balance > 0 && <span>Payment due {shortDate(due)}</span>}
        {lastPaid && (
          <span>
            Last paid {money(lastPaid.amount)} on {formatDate(lastPaid.date).replace(/, \d{4}$/, '')}
          </span>
        )}
      </div>

      <div className="invest-actions">
        <button className="btn" onClick={onPay}>
          <Icon name="check" size={16} />
          Record payment
        </button>
      </div>
    </div>
  )
}

function PaymentForm({ card, onClose }: { card: Account; onClose: () => void }) {
  const { data, update } = useStore()
  const cashAccounts = data.accounts.filter((a) => CASH_TYPE_IDS.includes(a.typeId))
  const [amount, setAmount] = useState(card.balance > 0 ? card.balance.toFixed(2) : '')
  const [date, setDate] = useState(todayIso())
  // Most people pay from chequing, so pick it first if there is one
  const [fromAccountId, setFromAccountId] = useState(
    (cashAccounts.find((a) => a.typeId === 'chequing') ?? cashAccounts[0])?.id ?? ''
  )
  const value = parseAmount(amount)
  const valid = !Number.isNaN(value) && value > 0 && date !== ''
  const after = card.balance - (valid ? value : 0)

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    update((d) => recordCardPayment(d, card.id, { amount: value, date, fromAccountId: fromAccountId || undefined }))
    onClose()
  }

  return (
    <Modal title={`Pay ${card.name}`} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <p className="muted">
          {card.balance > 0
            ? `You owe ${money(card.balance)} right now.`
            : card.balance < 0
              ? `You have a ${money(-card.balance)} credit right now.`
              : "You don't owe anything right now."}
        </p>
        <div className="form-row">
          <Field label="Amount paid">
            <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Paid from" hint="Loonie takes the amount out of this account too.">
          <select className="input" value={fromAccountId} onChange={(e) => setFromAccountId(e.target.value)}>
            <option value="">Don't change any balance</option>
            {cashAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        {valid && (
          <p className={after < 0 ? 'positive' : 'muted'}>
            {after > 0
              ? `After this payment you'll owe ${money(after)}.`
              : after === 0
                ? "After this payment you'll owe nothing."
                : `You're paying ${money(-after)} more than you owe. That stays on the card as a credit.`}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Save payment
          </button>
        </div>
      </form>
    </Modal>
  )
}
