import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { PageHeader } from '@/components/ui'
import { isLiability, totals, typeOf } from '@/lib/accounts'
import { monthlyBillsTotal } from '@/lib/bills'
import { monthKey } from '@/lib/dates'
import { monthLabel } from '@/lib/expenses'
import type { Income as IncomeEntry } from '@shared/types'
import { formatDate, money, moneyRound, ordinal, parseAmount, toIso } from '@/lib/format'
import { perMonth } from '@/lib/goals'
import { expectedIncome, markReceived } from '@/lib/income'
import { investmentFor, setBalance } from '@/lib/investments'
import { useStore } from '@/store'
import { BillForm } from './Bills'
import { IncomeForm, ReceiveForm } from './Income'

// Income comes first, so the balances you type next already include it and nothing is counted twice
const STEPS = ['Income', 'Balances', 'Bills', 'Goals', 'Done'] as const
type Step = (typeof STEPS)[number]

/** Reads a typed amount. Returns undefined if it didn't change or isn't a number. */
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
  const [addingIncome, setAddingIncome] = useState(false)
  const [receiving, setReceiving] = useState<IncomeEntry | null>(null)
  const activeGoals = data.goals.filter((g) => g.saved < g.target)
  const current: Step = STEPS[step]
  const last = STEPS.length - 1
  // Expected income due by the end of this month
  const endOfMonth = toIso(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0))
  const dueIncome = expectedIncome(data).filter((i) => i.date <= endOfMonth)
  const receivedThisMonth = data.income.filter((i) => i.status === 'received' && i.date.startsWith(month))

  function next() {
    if (current === 'Balances') {
      // setBalance also saves investment values for the growth chart
      update((d) =>
        d.accounts.reduce((next, a) => {
          const value = changed(balances[a.id], a.balance)
          return value === undefined ? next : setBalance(next, a.id, value)
        }, d)
      )
    } else if (current === 'Bills') {
      update((d) => ({
        ...d,
        bills: d.bills.map((b) => {
          const value = changed(billAmounts[b.id], b.amount)
          return value === undefined ? b : { ...b, amount: value }
        })
      }))
    } else if (current === 'Goals') {
      // Last step: save goal money and mark this month's check-in as done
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
        {current === 'Income' && (
          <>
            <h2>Did any money come in?</h2>
            <p className="muted step-intro">OSAP, a paycheque, money from family. Mark expected income as received or add something new.</p>
            {dueIncome.length === 0 && receivedThisMonth.length === 0 && (
              <p className="subtle">Nothing expected this month.</p>
            )}
            <div className="checkin-list">
              {dueIncome.map((i) => (
                <div key={i.id} className="checkin-row">
                  <span className="grow">
                    {i.source}
                    <span className="subtle"> · expected {formatDate(i.date)}</span>
                  </span>
                  <span className="num">{money(i.amount)}</span>
                  <button className="btn" onClick={() => setReceiving(i)}>
                    <Icon name="check" size={16} />
                    Received
                  </button>
                </div>
              ))}
              {receivedThisMonth.map((i) => (
                <div key={i.id} className="checkin-row">
                  <span className="grow">
                    {i.source}
                    <span className="subtle"> · received {formatDate(i.date)}</span>
                  </span>
                  <span className="num positive">+{money(i.amount)}</span>
                  <span className="badge positive">
                    <Icon name="check" size={13} />
                    Done
                  </span>
                </div>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 16 }} onClick={() => setAddingIncome(true)}>
              <Icon name="plus" size={16} />
              Add income
            </button>
          </>
        )}

        {current === 'Balances' && (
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
                    <span className="subtle">
                      {isLiability(data, a) ? 'Owed' : investmentFor(data, a.id) ? 'Worth today' : 'Balance'}
                    </span>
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

        {current === 'Bills' && (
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

        {current === 'Goals' && (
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

        {current === 'Done' && (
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
          {step > 0 && step < last && (
            <button className="btn" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          <span className="spacer" />
          {step < last ? (
            <button className="btn primary" onClick={next}>
              {step === last - 1 ? 'Save and finish' : 'Next'}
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
      {addingIncome && <IncomeForm allowDeposit={false} onClose={() => setAddingIncome(false)} />}
      {receiving && (
        <ReceiveForm
          income={receiving}
          allowDeposit={false}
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
