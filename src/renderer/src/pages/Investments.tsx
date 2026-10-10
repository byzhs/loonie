import { useState, type FormEvent } from 'react'
import { CASH_TYPE_IDS, type Account, type Investment } from '@shared/types'
import { investmentName, monthKeyOf } from '@shared/investments'
import { ContributionPrompts } from '@/components/ContributionPrompts'
import { GrowthChart } from '@/components/GrowthChart'
import { Icon } from '@/components/Icon'
import { DeleteButton, EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { monthKey, shortDate } from '@/lib/dates'
import { addMonths, monthLabel } from '@/lib/expenses'
import { money, moneyRound, ordinal, parseAmount, parseDate, percent, todayIso } from '@/lib/format'
import {
  addContribution,
  combinedHistory,
  currentValue,
  history,
  nextPlanDate,
  project,
  setBalance,
  totalInvested
} from '@/lib/investments'
import { newId, useStore } from '@/store'

const DEFAULT_RETURN = 0.05

function Gain({ value, invested }: { value: number; invested: number }) {
  const gain = value - invested
  if (invested <= 0) return null
  return (
    <span className={gain >= 0 ? 'positive' : 'negative'}>
      {gain >= 0 ? '+' : '−'}
      {money(Math.abs(gain))} ({gain >= 0 ? '+' : '−'}
      {percent(Math.abs(gain) / invested)})
    </span>
  )
}

export function Investments() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Investment | 'new' | null>(null)
  const [updating, setUpdating] = useState<Investment | null>(null)
  const [contributing, setContributing] = useState<Investment | null>(null)
  const totalValue = data.investments.reduce((s, i) => s + currentValue(data, i), 0)
  const totalIn = data.investments.reduce((s, i) => s + totalInvested(data, i), 0)

  return (
    <div className="page">
      <PageHeader
        title="Investments"
        subtitle="Your TFSA, RRSP, gold or anything else. You update the value, Loonie tracks the rest."
        action={
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            Add investment
          </button>
        }
      />

      <ContributionPrompts />

      {data.investments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="chart"
            title="No investments yet"
            action={
              <button className="btn primary" onClick={() => setEditing('new')}>
                Add an investment
              </button>
            }
          >
            Track a TFSA, RRSP, gold or anything else. Set a monthly amount and Loonie will remind you on the day.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Worth today</div>
              <div className="stat-value">{moneyRound(totalValue)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Put in</div>
              <div className="stat-value">{moneyRound(totalIn)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Gain or loss</div>
              <div className={`stat-value ${totalValue >= totalIn ? 'positive' : 'negative'}`}>
                {totalValue >= totalIn ? '+' : '−'}
                {moneyRound(Math.abs(totalValue - totalIn))}
              </div>
              {totalIn > 0 && (
                <div className="stat-note">
                  {totalValue >= totalIn ? '+' : '−'}
                  {percent(Math.abs(totalValue - totalIn) / totalIn)} on what you put in
                </div>
              )}
            </div>
          </div>

          {data.investments.length > 1 && (
            <div className="card" style={{ marginTop: 16 }}>
              <h2>All investments</h2>
              <GrowthChart points={combinedHistory(data)} />
            </div>
          )}

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            {data.investments.map((inv) => (
              <InvestmentTile
                key={inv.id}
                investment={inv}
                onEdit={() => setEditing(inv)}
                onUpdate={() => setUpdating(inv)}
                onContribute={() => setContributing(inv)}
              />
            ))}
          </div>

          <Estimate />
        </>
      )}

      {editing && <InvestmentForm investment={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {updating && <UpdateValueForm investment={updating} onClose={() => setUpdating(null)} />}
      {contributing && (
        <ContributionForm
          investment={contributing}
          title={`Add to ${investmentName(data, contributing)}`}
          onClose={() => setContributing(null)}
        />
      )}
    </div>
  )
}

function InvestmentTile({
  investment,
  onEdit,
  onUpdate,
  onContribute
}: {
  investment: Investment
  onEdit: () => void
  onUpdate: () => void
  onContribute: () => void
}) {
  const { data } = useStore()
  const account = data.accounts.find((a) => a.id === investment.accountId)
  const type = data.accountTypes.find((t) => t.id === account?.typeId)
  const value = currentValue(data, investment)
  const invested = totalInvested(data, investment)
  const next = nextPlanDate(investment)

  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div className="row">
        <h2 className="spacer">{account?.name}</h2>
        {type && <span className="badge">{type.name}</span>}
        <button className="icon-btn" aria-label={`Edit ${account?.name}`} onClick={onEdit}>
          <Icon name="pencil" size={16} />
        </button>
      </div>

      <div>
        <div className="stat-value" style={{ fontSize: 26, marginTop: 0 }}>
          {money(value)}
        </div>
        <div className="invest-meta subtle num">
          <span>Put in {money(invested)}</span>
          <Gain value={value} invested={invested} />
          {account && <span>Value updated {shortDate(parseDate(account.updatedAt))}</span>}
        </div>
      </div>

      <GrowthChart points={history(data, investment)} />

      {investment.plan && next && (
        <p className="subtle">
          Plan: <strong className="num">{money(investment.plan.amount)}</strong> on the {ordinal(investment.plan.day)} ·{' '}
          {next < new Date(new Date().toDateString()) ? `${shortDate(next)}, waiting for you to confirm` : `next ${shortDate(next)}`}
        </p>
      )}

      <div className="invest-actions">
        <button className="btn" onClick={onUpdate}>
          Update value
        </button>
        <button className="btn" onClick={onContribute}>
          <Icon name="plus" size={16} />
          Add money
        </button>
      </div>
    </div>
  )
}

/** Cash accounts money can come out of. */
function FromAccountSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useStore()
  const accounts = data.accounts.filter((a) => CASH_TYPE_IDS.includes(a.typeId))
  return (
    <Field label="Taken from" hint="Loonie subtracts it from this account's balance.">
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

export function ContributionForm({
  investment,
  title,
  defaultAmount,
  onSave,
  onClose
}: {
  investment: Investment
  title: string
  defaultAmount?: number
  /** Custom save (e.g. confirming a planned contribution); defaults to a one-off contribution */
  onSave?: (c: { amount: number; date: string; fromAccountId?: string }) => void
  onClose: () => void
}) {
  const { update } = useStore()
  const [amount, setAmount] = useState(defaultAmount ? String(defaultAmount) : '')
  const [date, setDate] = useState(todayIso())
  const [fromAccountId, setFromAccountId] = useState(investment.plan?.fromAccountId ?? '')
  const value = parseAmount(amount)
  const valid = !Number.isNaN(value) && value > 0 && date !== ''

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const c = { amount: value, date, fromAccountId: fromAccountId || undefined }
    if (onSave) onSave(c)
    else update((d) => addContribution(d, investment, c))
    onClose()
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="form-row">
          <Field label="Amount">
            <input className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
          </Field>
          <Field label="Date">
            <input className="input" type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <FromAccountSelect value={fromAccountId} onChange={setFromAccountId} />
        <p className="subtle">This also raises the investment's value by the same amount.</p>
        <div className="form-actions">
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

function UpdateValueForm({ investment, onClose }: { investment: Investment; onClose: () => void }) {
  const { data, update } = useStore()
  const [value, setValue] = useState(currentValue(data, investment).toFixed(2))
  const parsed = parseAmount(value)
  const valid = !Number.isNaN(parsed) && parsed >= 0

  return (
    <Modal title={`What's ${investmentName(data, investment)} worth today?`} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          update((d) => setBalance(d, investment.accountId, parsed))
          onClose()
        }}
      >
        <Field label="Current value" hint="Check your investing app or bank and type in today's total.">
          <input className="input num" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </Field>
        <div className="form-actions">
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

function InvestmentForm({ investment, onClose }: { investment?: Investment; onClose: () => void }) {
  const { data, update } = useStore()
  const linked = new Set(data.investments.map((i) => i.accountId))
  const investableTypes = data.accountTypes.filter((t) => t.kind === 'asset' && !CASH_TYPE_IDS.includes(t.id))
  const candidates = data.accounts.filter(
    (a) => !linked.has(a.id) && investableTypes.some((t) => t.id === a.typeId)
  )
  const existing = investment && data.accounts.find((a) => a.id === investment.accountId)

  const [accountId, setAccountId] = useState(investment?.accountId ?? candidates[0]?.id ?? 'new')
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState(investableTypes[0]?.id ?? 'investment')
  const selected = data.accounts.find((a) => a.id === accountId)
  const [value, setValue] = useState(selected ? String(selected.balance) : '')
  const [started, setStarted] = useState(investment ? String(investment.startingInvested) : '')
  const [planOn, setPlanOn] = useState(!!investment?.plan)
  const [planAmount, setPlanAmount] = useState(investment?.plan ? String(investment.plan.amount) : '')
  const [planDay, setPlanDay] = useState(investment?.plan ? String(investment.plan.day) : '')
  const [fromAccountId, setFromAccountId] = useState(investment?.plan?.fromAccountId ?? '')

  const parsedValue = parseAmount(value)
  const parsedStarted = started.trim() === '' ? parsedValue : parseAmount(started)
  const parsedPlan = parseAmount(planAmount)
  const day = Number(planDay)
  const planValid = !planOn || (parsedPlan > 0 && Number.isInteger(day) && day >= 1 && day <= 31)
  const valid =
    (investment || accountId !== 'new' || newName.trim() !== '') &&
    (investment !== undefined || (!Number.isNaN(parsedValue) && parsedValue >= 0)) &&
    !Number.isNaN(parsedStarted) &&
    parsedStarted >= 0 &&
    planValid

  function pickAccount(id: string) {
    setAccountId(id)
    const a = data.accounts.find((x) => x.id === id)
    setValue(a ? String(a.balance) : '')
  }

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const today = new Date()
    const plan = planOn
      ? {
          ...investment?.plan,
          amount: parsedPlan,
          day,
          fromAccountId: fromAccountId || undefined,
          // A plan whose day has already passed this month starts next month
          lastHandled:
            investment?.plan?.lastHandled ?? (day < today.getDate() ? monthKeyOf(today) : undefined)
        }
      : undefined

    if (investment) {
      update((d) => ({
        ...d,
        investments: d.investments.map((i) =>
          i.id === investment.id ? { ...i, startingInvested: parsedStarted, plan } : i
        )
      }))
    } else {
      update((d) => {
        let next = d
        let id = accountId
        if (accountId === 'new') {
          const account: Account = { id: newId(), name: newName.trim(), typeId: newType, balance: 0, updatedAt: todayIso() }
          next = { ...next, accounts: [...next.accounts, account] }
          id = account.id
        }
        const inv: Investment = { id: newId(), accountId: id, startingInvested: parsedStarted, plan, createdAt: todayIso() }
        next = { ...next, investments: [...next.investments, inv] }
        return setBalance(next, id, parsedValue)
      })
    }
    onClose()
  }

  function stopTracking() {
    update((d) => ({
      ...d,
      investments: d.investments.filter((i) => i.id !== investment!.id),
      contributions: d.contributions.filter((c) => c.investmentId !== investment!.id),
      valueHistory: d.valueHistory.filter((s) => s.investmentId !== investment!.id)
    }))
    onClose()
  }

  return (
    <Modal title={investment ? `Edit ${existing?.name}` : 'Add investment'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        {!investment && (
          <>
            <Field label="Account" hint="Your TFSA from the Accounts page, or a new one (e.g. Gold).">
              <select className="input" value={accountId} onChange={(e) => pickAccount(e.target.value)}>
                {candidates.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                <option value="new">+ New account…</option>
              </select>
            </Field>
            {accountId === 'new' && (
              <div className="form-row">
                <Field label="Name">
                  <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Gold" />
                </Field>
                <Field label="Type">
                  <select className="input" value={newType} onChange={(e) => setNewType(e.target.value)}>
                    {investableTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </>
        )}
        <div className="form-row">
          {!investment && (
            <Field label="Worth today">
              <input className="input num" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0.00" />
            </Field>
          )}
          <Field label="Put in so far" hint={investment ? undefined : 'Total deposited. Not sure? Leave blank.'}>
            <input
              className="input num"
              inputMode="decimal"
              value={started}
              onChange={(e) => setStarted(e.target.value)}
              placeholder={investment ? '0.00' : 'Same as worth today'}
            />
          </Field>
        </div>

        <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
          <button
            type="button"
            className="toggle"
            role="switch"
            aria-checked={planOn}
            aria-label="Monthly plan"
            onClick={() => setPlanOn(!planOn)}
          />
          <span>Remind me to invest every month</span>
        </label>
        {planOn && (
          <>
            <div className="form-row">
              <Field label="Amount each month">
                <input className="input num" inputMode="decimal" value={planAmount} onChange={(e) => setPlanAmount(e.target.value)} placeholder="e.g. 200" />
              </Field>
              <Field label="Day of the month">
                <input className="input num" inputMode="numeric" value={planDay} onChange={(e) => setPlanDay(e.target.value)} placeholder="e.g. 15" />
              </Field>
            </div>
            <FromAccountSelect value={fromAccountId} onChange={setFromAccountId} />
          </>
        )}

        <div className="form-actions">
          {investment && <DeleteButton onConfirm={stopTracking} label="Stop tracking" />}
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

/** 5-month ESTIMATE using the monthly plan and an adjustable expected return. */
function Estimate() {
  const { data, update } = useStore()
  const [scope, setScope] = useState('all')
  const scoped = scope === 'all' ? data.investments : data.investments.filter((i) => i.id === scope)
  const planned = scoped.reduce((s, i) => s + (i.plan?.amount ?? 0), 0)
  const [monthly, setMonthly] = useState<string | null>(null)
  const expected = data.settings.expectedReturn ?? DEFAULT_RETURN
  const start = scoped.reduce((s, i) => s + currentValue(data, i), 0)
  const perMonth = monthly === null ? planned : Math.max(0, parseAmount(monthly) || 0)
  const values = project(start, perMonth, expected)
  const max = Math.max(start, ...values, 1)
  const thisMonth = monthKey()
  const added = perMonth * values.length
  const growth = values[values.length - 1] - start - added

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Next 5 months</h2>
        <span className="estimate-label">Estimate only</span>
      </div>

      <div className="estimate-controls">
        <Field label="Investment">
          <select className="input" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">All investments</option>
            {data.investments.map((i) => (
              <option key={i.id} value={i.id}>
                {investmentName(data, i)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Adding each month">
          <input
            className="input num"
            inputMode="decimal"
            value={monthly ?? String(planned)}
            onChange={(e) => setMonthly(e.target.value)}
          />
        </Field>
        <Field label={`Expected return: ${(expected * 100).toFixed(1)}% a year`}>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={expected * 100}
            aria-label="Expected yearly return"
            onChange={(e) =>
              update((d) => ({ ...d, settings: { ...d.settings, expectedReturn: Number(e.target.value) / 100 } }))
            }
          />
        </Field>
      </div>

      <div className="estimate-bars" role="img" aria-label="Estimated value over the next five months">
        {[start, ...values].map((v, i) => (
          <div key={i} className={`bar-col ${i === 0 ? 'now' : ''}`}>
            <span className="bar-value num">{moneyRound(v)}</span>
            <span className="bar-track">
              <span className="bar" style={{ height: `${(v / max) * 100}%` }} />
            </span>
            <span className="bar-label">{i === 0 ? 'Now' : monthLabel(addMonths(thisMonth, i), 'short')}</span>
          </div>
        ))}
      </div>

      <p className="subtle" style={{ marginTop: 16 }}>
        You'd add {moneyRound(added)}, and at {(expected * 100).toFixed(1)}% a year it might grow by about{' '}
        {moneyRound(growth)}. This is an estimate, not a promise. Real investments go up and down, and short periods
        can easily lose money.
      </p>
    </div>
  )
}
