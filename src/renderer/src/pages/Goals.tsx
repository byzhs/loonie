import { useState, type FormEvent } from 'react'
import type { Goal } from '@shared/types'
import { Icon } from '@/components/Icon'
import { DeleteButton, EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { formatDate, money, moneyRound, parseAmount, parseDate, percent, todayIso } from '@/lib/format'
import { goalStatus, monthsLeft, perMonth, progress, statusLabel, statusTone } from '@/lib/goals'
import { newId, useStore } from '@/store'

export function Goals() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  const [contributing, setContributing] = useState<Goal | null>(null)
  const active = data.goals.filter((g) => g.saved < g.target)
  const monthlyNeeded = active.reduce((s, g) => s + perMonth(g), 0)

  return (
    <div className="page">
      <PageHeader
        title="Savings goals"
        subtitle={
          active.length > 0
            ? `To stay on track, set aside ${moneyRound(monthlyNeeded)} a month across your goals.`
            : 'Save toward something that matters.'
        }
        action={
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            New goal
          </button>
        }
      />

      {data.goals.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="target"
            title="No goals yet"
            action={
              <button className="btn primary" onClick={() => setEditing('new')}>
                Create a goal
              </button>
            }
          >
            A car, a trip, an emergency fund. Set a target and a date and Loonie tells you what to save each month.
          </EmptyState>
        </div>
      ) : (
        <div className="grid grid-2">
          {[...data.goals]
            // Active goals first (soonest target date), reached goals at the end
            .sort(
              (a, b) =>
                Number(a.saved >= a.target) - Number(b.saved >= b.target) || a.targetDate.localeCompare(b.targetDate)
            )
            .map((goal) => (
              <GoalTile
                key={goal.id}
                goal={goal}
                onEdit={() => setEditing(goal)}
                onContribute={() => setContributing(goal)}
              />
            ))}
        </div>
      )}

      {editing && <GoalForm goal={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {contributing && <Contribute goal={contributing} onClose={() => setContributing(null)} />}
    </div>
  )
}

function GoalTile({ goal, onEdit, onContribute }: { goal: Goal; onEdit: () => void; onContribute: () => void }) {
  const status = goalStatus(goal)
  const ratio = progress(goal)
  const months = monthsLeft(goal)

  return (
    <div className="card stack" style={{ gap: 14 }}>
      <div className="row">
        <h2 className="spacer">{goal.name}</h2>
        <span className={`badge ${statusTone[status]}`}>{statusLabel[status]}</span>
        <button className="icon-btn" aria-label={`Edit ${goal.name}`} onClick={onEdit}>
          <Icon name="pencil" size={16} />
        </button>
      </div>

      <div>
        <span className="stat-value" style={{ fontSize: 24 }}>
          {money(goal.saved)}
        </span>
        <span className="muted num"> of {money(goal.target)}</span>
      </div>

      <div className="stack" style={{ gap: 6 }}>
        <div className={`progress ${status === 'done' ? 'positive' : ''}`}>
          <div style={{ width: `${ratio * 100}%` }} />
        </div>
        <span className="subtle">
          {percent(ratio)} · target {formatDate(goal.targetDate)}
        </span>
      </div>

      <div className="goal-footer">
        {status === 'done' ? (
          <span className="positive">You reached this goal.</span>
        ) : status === 'overdue' ? (
          <span>{money(goal.target - goal.saved)} still to go. Consider moving the date.</span>
        ) : (
          <span>
            Save <strong className="num">{money(perMonth(goal))}</strong> a month
            <span className="subtle">
              {' '}
              for {months} {months === 1 ? 'month' : 'months'}
            </span>
          </span>
        )}
        {status !== 'done' && (
          <button className="btn" onClick={onContribute}>
            <Icon name="plus" size={16} />
            Add money
          </button>
        )}
      </div>
    </div>
  )
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { update } = useStore()
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [saved, setSaved] = useState(goal ? String(goal.saved) : '')
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const targetAmount = parseAmount(target)
  const savedAmount = saved.trim() === '' ? 0 : parseAmount(saved)
  const valid =
    name.trim() !== '' &&
    targetAmount > 0 &&
    !Number.isNaN(savedAmount) &&
    savedAmount >= 0 &&
    targetDate !== '' &&
    (goal !== undefined || parseDate(targetDate) > new Date())

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const saved: Goal = {
      id: goal?.id ?? newId(),
      name: name.trim(),
      target: targetAmount,
      saved: savedAmount,
      startSaved: goal ? goal.startSaved : savedAmount,
      targetDate,
      createdAt: goal?.createdAt ?? todayIso()
    }
    update((d) => ({
      ...d,
      goals: goal ? d.goals.map((g) => (g.id === goal.id ? saved : g)) : [...d.goals, saved]
    }))
    onClose()
  }

  function remove() {
    update((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== goal!.id) }))
    onClose()
  }

  return (
    <Modal title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="What are you saving for?">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Car" autoFocus />
        </Field>
        <div className="form-row">
          <Field label="Target amount">
            <input className="input num" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="e.g. 15,000" />
          </Field>
          <Field label="Saved so far">
            <input className="input num" inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0.00" />
          </Field>
        </div>
        <Field label="Target date">
          <input className="input" type="date" value={targetDate} min={todayIso()} onChange={(e) => setTargetDate(e.target.value)} />
        </Field>
        <div className="form-actions">
          {goal && <DeleteButton onConfirm={remove} />}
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

function Contribute({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { update } = useStore()
  const [amount, setAmount] = useState('')
  const value = parseAmount(amount)
  const valid = !Number.isNaN(value) && value > 0

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    update((d) => ({
      ...d,
      goals: d.goals.map((g) => (g.id === goal.id ? { ...g, saved: Math.round((g.saved + value) * 100) / 100 } : g))
    }))
    onClose()
  }

  return (
    <Modal title={`Add to ${goal.name}`} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="Amount" hint={`Currently ${money(goal.saved)} of ${money(goal.target)}`}>
          <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Add
          </button>
        </div>
      </form>
    </Modal>
  )
}
