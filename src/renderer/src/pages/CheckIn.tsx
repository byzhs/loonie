import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { PageHeader } from '@/components/ui'
import { isLiability, totals, typeOf } from '@/lib/accounts'
import { monthlyBillsTotal } from '@/lib/bills'
import { monthKey } from '@/lib/dates'
import { monthLabel } from '@/lib/expenses'
import { money, moneyRound, ordinal, parseAmount, todayIso } from '@/lib/format'
import { perMonth } from '@/lib/goals'
import { useStore } from '@/store'
import { BillForm } from './Bills'

const STEPS = ['Balances', 'Bills', 'Goals', 'Done'] as const

/** Parse a draft amount; returns undefined when unchanged or invalid. */
function changed(draft: string | undefined, original: number): number | undefined {
  if (draft === undefined) return undefined
  const value = parseAmount(draft)
  return Number.isNaN(value) || value === original ? undefined : value
}

export function CheckIn({ onFinish }: { onFinish: () => void }) {
  const { data, update } = useStore()
  const month = monthKey()
  const done = data.settings.lastCheckIn === month
  const [started, setStarted] = useState(!done)
  const [step, setStep] = useState(0)
  const [balances, setBalances] = useState<Record<string, string>>({})
  const [billAmounts, setBillAmounts] = useState<Record<string, string>>({})
  const [contributions, setContributions] = useState<Record<string, string>>({})
  const [addingBill, setAddingBill] = useState(false)
  const activeGoals = data.goals.filter((g) => g.saved < g.target)

  function next() {
    if (step === 0) {
      update((d) => ({
        ...d,
        accounts: d.accounts.map((a) => {
          const value = changed(balances[a.id], a.balance)
          return value === undefined ? a : { ...a, balance: value, updatedAt: todayIso() }
        })
      }))
    } else if (step === 1) {
      update((d) => ({
        ...d,
        bills: d.bills.map((b) => {
          const value = changed(billAmounts[b.id], b.amount)
          return value === undefined ? b : { ...b, amount: value }
        })
      }))
    } else if (step === 2) {
      // Last step with input: save contributions and mark this month's check-in as done
      update((d) => ({
        ...d,
        goals: d.goals.map((g) => {
          const value = parseAmount(contributions[g.id] ?? '')
          return Number.isNaN(value) || value <= 0 ? g : { ...g, saved: Math.round((g.saved + value) * 100) / 100 }
        }),
        settings: { ...d.settings, lastCheckIn: month }
      }))
    }
    setStep(step + 1)
  }

  if (!started) {
    return (
      <div className="page">
        <PageHeader title="Monthly check-in" />
        <div className="card checkin-done">
          <div className="empty-icon positive-icon">
            <Icon name="check" size={20} />
          </div>
          <h2>You're all set for {monthLabel(month)}</h2>
          <p className="muted">Your next check-in will be on the 1st. You can run it again anytime.</p>
          <button className="btn" onClick={() => setStarted(true)}>
            Run it again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page checkin">
      <PageHeader title="Monthly check-in" subtitle={`A quick review for ${monthLabel(month)}. About two minutes.`} />

      <ol className="stepper" aria-label="Check-in steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i === step ? 'current' : i < step ? 'complete' : ''} aria-current={i === step ? 'step' : undefined}>
            <span className="step-dot">{i < step ? <Icon name="check" size={13} /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="card">
        {step === 0 && (
          <>
            <h2>Update your balances</h2>
            <p className="muted step-intro">Check your banking app and type in today's numbers. Leave anything that hasn't changed.</p>
            {data.accounts.length === 0 ? (
              <p className="subtle">You don't have any accounts yet. Add them on the Accounts page.</p>
            ) : (
              <div className="checkin-list">
                {data.accounts.map((a) => (
                  <label key={a.id} className="checkin-row">
                    <span className="grow">
                      {a.name}
                      <span className="subtle"> · {typeOf(data, a)?.name}</span>
                    </span>
                    <span className="subtle">{isLiability(data, a) ? 'Owed' : 'Balance'}</span>
                    <input
                      className="input num"
                      inputMode="decimal"
                      value={balances[a.id] ?? a.balance.toFixed(2)}
                      onChange={(e) => setBalances({ ...balances, [a.id]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <h2>Review your bills</h2>
            <p className="muted step-intro">Did any amounts change, like hydro or a new subscription price? Add anything new.</p>
            <div className="checkin-list">
              {data.bills.map((b) => (
                <label key={b.id} className="checkin-row">
                  <span className="grow">
                    {b.name}
                    <span className="subtle"> · on the {ordinal(b.dueDay)}</span>
                  </span>
                  <input
                    className="input num"
                    inputMode="decimal"
                    value={billAmounts[b.id] ?? b.amount.toFixed(2)}
                    onChange={(e) => setBillAmounts({ ...billAmounts, [b.id]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 16 }} onClick={() => setAddingBill(true)}>
              <Icon name="plus" size={16} />
              Add a bill
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <h2>Put money toward your goals</h2>
            <p className="muted step-intro">Record anything you moved into savings this month. Leave blank to skip.</p>
            {activeGoals.length === 0 ? (
              <p className="subtle">No active goals right now.</p>
            ) : (
              <div className="checkin-list">
                {activeGoals.map((g) => (
                  <label key={g.id} className="checkin-row">
                    <span className="grow">
                      {g.name}
                      <span className="subtle">
                        {' '}
                        · {money(g.saved)} of {money(g.target)}
                      </span>
                    </span>
                    <span className="subtle">Suggested {moneyRound(perMonth(g))}</span>
                    <input
                      className="input num"
                      inputMode="decimal"
                      placeholder="$0"
                      value={contributions[g.id] ?? ''}
                      onChange={(e) => setContributions({ ...contributions, [g.id]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h2>All done</h2>
            <p className="muted step-intro">Here's where things stand.</p>
            <div className="grid grid-3">
              <div>
                <div className="stat-label">Net worth</div>
                <div className="stat-value">{moneyRound(totals(data).netWorth)}</div>
              </div>
              <div>
                <div className="stat-label">Bills each month</div>
                <div className="stat-value">{moneyRound(monthlyBillsTotal(data))}</div>
              </div>
              <div>
                <div className="stat-label">Goals to fund</div>
                <div className="stat-value">{moneyRound(activeGoals.reduce((s, g) => s + perMonth(g), 0))}</div>
                <div className="stat-note">per month</div>
              </div>
            </div>
          </>
        )}

        <div className="form-actions" style={{ marginTop: 28 }}>
          {step > 0 && step < 3 && (
            <button className="btn" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          <span className="spacer" />
          {step < 3 ? (
            <button className="btn primary" onClick={next}>
              {step === 2 ? 'Save and finish' : 'Next'}
              <Icon name="chevronRight" size={16} />
            </button>
          ) : (
            <button className="btn primary" onClick={onFinish}>
              Go to dashboard
            </button>
          )}
        </div>
      </div>

      {addingBill && <BillForm onClose={() => setAddingBill(false)} />}
    </div>
  )
}
