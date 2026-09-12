import { useState } from 'react'
import type { Account } from '@shared/types'
import { Icon } from '@/components/Icon'
import { EmptyState, PageHeader } from '@/components/ui'
import { creditCards, utilization, utilizationTone } from '@/lib/accounts'
import { daysUntil, dueLabel, dueTone, nextOccurrence, shortDate } from '@/lib/dates'
import { money, moneyRound, ordinal, percent } from '@/lib/format'
import { useStore } from '@/store'
import { AccountForm } from './Accounts'

export function Cards() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)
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
              <CardTile key={card.id} card={card} onEdit={() => setEditing(card)} />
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
    </div>
  )
}

function CardTile({ card, onEdit }: { card: Account; onEdit: () => void }) {
  const ratio = utilization(card)
  const due = card.dueDay ? nextOccurrence(card.dueDay) : null
  const days = due ? daysUntil(due) : null
  const tone = days !== null && card.balance > 0 ? dueTone(days) : ''

  return (
    <div className="card stack" style={{ gap: 14 }}>
      <div className="row">
        <h2 className="spacer">
          {card.name}
        </h2>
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
        <span className="stat-value" style={{ fontSize: 24 }}>
          {money(card.balance)}
        </span>
        <span className="muted num">{card.creditLimit ? ` of ${money(card.creditLimit)}` : ''}</span>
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
        {due && <span>Payment due {shortDate(due)}</span>}
      </div>
    </div>
  )
}
