import type { PageId } from '@/App'
import { Icon } from '@/components/Icon'
import { Suggestions } from '@/components/Suggestions'
import { PageHeader } from '@/components/ui'
import { creditCards, totals } from '@/lib/accounts'
import { upcomingBills } from '@/lib/bills'
import { daysUntil, dueLabel, dueTone, monthKey, nextOccurrence, shortDate } from '@/lib/dates'
import { monthLabel, monthlyAverage, monthProgress, monthTotal } from '@/lib/expenses'
import { money, moneyRound, parseDate, percent } from '@/lib/format'
import { goalStatus, perMonth, progress, statusLabel, statusTone } from '@/lib/goals'
import { expectedIncome, runway } from '@/lib/income'
import { useStore } from '@/store'

const UPCOMING_DAYS = 14

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function Dashboard({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { data } = useStore()
  const now = new Date()
  const month = monthKey(now)
  const checkInDue = data.settings.lastCheckIn !== month
  const isEmpty =
    data.accounts.length === 0 &&
    data.expenses.length === 0 &&
    data.bills.length === 0 &&
    data.goals.length === 0 &&
    data.income.length === 0

  return (
    <div className="page">
      <PageHeader
        title={greeting(now.getHours())}
        subtitle={now.toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })}
      />

      {isEmpty ? (
        <Welcome onNavigate={onNavigate} />
      ) : (
        <>
          {checkInDue && (
            <div className="banner">
              <Icon name="calendar" size={20} />
              <div className="grow">
                <h3>Time for your {monthLabel(month).split(' ')[0]} check-in</h3>
                <p className="subtle">Update balances and review bills. About two minutes.</p>
              </div>
              <button className="btn primary" onClick={() => onNavigate('checkin')}>
                Start
              </button>
            </div>
          )}

          <MoneyLasts onNavigate={onNavigate} />

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <NetWorth onNavigate={onNavigate} />
            <Spending onNavigate={onNavigate} />
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <ComingUp onNavigate={onNavigate} />
            <GoalsSummary onNavigate={onNavigate} />
          </div>

          <div style={{ marginTop: 16 }}>
            <Suggestions onNavigate={onNavigate} />
          </div>
        </>
      )}
    </div>
  )
}

type NavProps = { onNavigate: (page: PageId) => void }

function CardHeading({ title, link, onClick }: { title: string; link: string; onClick: () => void }) {
  return (
    <div className="dash-heading">
      <span className="stat-label">{title}</span>
      <button className="link-btn" onClick={onClick}>
        {link}
      </button>
    </div>
  )
}

const longDate = (d: Date): string => d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })

/** How long spendable cash lasts at the usual pace, counting expected income like OSAP. */
function MoneyLasts({ onNavigate }: NavProps) {
  const { data } = useStore()
  const r = runway(data)
  if (!r) return null

  const monthlyOut = r.monthlySpending + r.monthlyBills
  const runOutDays = r.runOut ? daysUntil(r.runOut) : null
  const lastIncome = r.incomes[r.incomes.length - 1]
  // Timeline: out to the run-out day and the missed payment, or the last expected payment if covered
  const scale = Math.max(runOutDays ?? lastIncome?.days ?? 90, r.gap?.days ?? 0, 30) * 1.08
  const at = (days: number) => `${(Math.min(days, scale) / scale) * 100}%`
  const labelled = r.gap ?? r.incomes[0]

  return (
    <div className="card">
      <CardHeading title="How long your money lasts" link="Income" onClick={() => onNavigate('income')} />
      <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
        <div className={`stat-value hero ${r.available <= 0 ? 'negative' : ''}`}>
          {r.available <= 0
            ? 'Out of cash'
            : r.noSpending
              ? 'No spending yet'
              : r.runOut
                ? `Until ${longDate(r.runOut)}`
                : 'Over a year'}
        </div>
        <span className="muted num">
          {moneyRound(r.available)} available · about {moneyRound(monthlyOut)} a month going out
        </span>
      </div>

      {!r.noSpending && r.available > 0 && (
        <div className="runway" aria-hidden="true">
          <div className="category-bar runway-bar">
            <div className={r.gap ? 'short' : ''} style={{ width: runOutDays === null ? '100%' : at(runOutDays) }} />
            {r.incomes
              .filter((e) => e.days <= scale)
              .map((e) => (
                <span key={`${e.income.id}-${e.days}`} className="avg-tick" style={{ left: at(e.days) }} />
              ))}
          </div>
          <div className="runway-labels subtle">
            <span>Today</span>
            {labelled && labelled.days <= scale && (
              <span style={{ left: at(labelled.days) }}>
                {labelled.income.source} {shortDate(labelled.date)}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="runway-note">
        {r.noSpending ? (
          <span className="subtle">Add your bills and log expenses to see how long your money lasts.</span>
        ) : r.gap ? (
          <span>
            <span className="badge negative">Short by {moneyRound(r.gap.shortfall)}</span> before {r.gap.income.source} on{' '}
            {longDate(r.gap.date)}.
            {r.gap.days >= 14 && (
              <> To make it, keep spending under {moneyRound(r.gap.safeMonthlySpending)} a month on top of bills.</>
            )}
          </span>
        ) : !r.runOut ? (
          <span>
            <span className="badge positive">
              <Icon name="check" size={13} />
              Covered
            </span>{' '}
            {r.incomes.length > 0
              ? 'With your expected income, your money lasts for at least the next year.'
              : 'Your money lasts more than a year at your usual pace.'}
          </span>
        ) : (
          <span className="subtle">
            {r.incomes.length === 0
              ? 'Add your next OSAP or paycheque as expected income to see if your money lasts until then.'
              : `No income expected after ${shortDate(lastIncome.date)}. Add your next OSAP or paycheque as expected income.`}
          </span>
        )}
      </div>
      {r.basis !== 'history' && (
        <p className="subtle" style={{ marginTop: 6 }}>
          {r.basis === 'bills-only'
            ? 'Based on your bills only for now. The estimate improves as you log expenses.'
            : 'Based on your spending so far this month. It gets more accurate after a full month.'}
        </p>
      )}
    </div>
  )
}

function NetWorth({ onNavigate }: NavProps) {
  const { data } = useStore()
  const { assets, debts, netWorth } = totals(data)

  return (
    <div className="card">
      <CardHeading title="Net worth" link="Accounts" onClick={() => onNavigate('accounts')} />
      <div className={`stat-value hero ${netWorth < 0 ? 'negative' : ''}`}>{moneyRound(netWorth)}</div>
      <div className="split">
        <div>
          <span className="subtle">Assets</span>
          <span className="num">{moneyRound(assets)}</span>
        </div>
        <div>
          <span className="subtle">Debts</span>
          <span className="num">{moneyRound(debts)}</span>
        </div>
      </div>
    </div>
  )
}

function Spending({ onNavigate }: NavProps) {
  const { data } = useStore()
  const month = monthKey()
  const spent = monthTotal(data, month)
  const average = monthlyAverage(data, month)
  const expected = average !== null ? average * monthProgress(month) : null
  const diff = expected ? (spent - expected) / expected : 0
  const scale = Math.max(spent, average ?? 0, 1)

  return (
    <div className="card">
      <CardHeading title="Spent this month" link="Expenses" onClick={() => onNavigate('expenses')} />
      <div className="row" style={{ alignItems: 'baseline' }}>
        <div className="stat-value hero">{moneyRound(spent)}</div>
        {expected !== null && expected > 0 && Math.abs(diff) >= 0.05 && (
          <span className={`badge ${diff > 0 ? 'warning' : 'positive'}`}>
            {percent(Math.abs(diff))} {diff > 0 ? 'over' : 'under'} pace
          </span>
        )}
      </div>
      {average === null ? (
        <p className="subtle" style={{ marginTop: 12 }}>
          Your monthly average appears after your first full month of expenses.
        </p>
      ) : (
        <>
          <div className="category-bar spend-bar" aria-hidden="true">
            <div style={{ width: `${(spent / scale) * 100}%` }} />
            {expected !== null && <span className="avg-tick" style={{ left: `${(expected / scale) * 100}%` }} />}
          </div>
          <div className="split">
            <div>
              <span className="subtle">Usual by today</span>
              <span className="num">{moneyRound(expected ?? 0)}</span>
            </div>
            <div>
              <span className="subtle">Monthly average</span>
              <span className="num">{moneyRound(average)}</span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

interface DueItem {
  id: string
  name: string
  detail: string
  amount: number
  date: Date
  days: number
  page: PageId
  incoming?: boolean
}

function ComingUp({ onNavigate }: NavProps) {
  const { data } = useStore()
  const bills: DueItem[] = upcomingBills(data).map(({ bill, date, days }) => ({
    id: bill.id,
    name: bill.name,
    detail: bill.kind,
    amount: bill.amount,
    date,
    days,
    page: 'bills'
  }))
  const cards: DueItem[] = creditCards(data)
    .filter((c) => c.balance > 0 && c.dueDay)
    .map((c) => {
      const date = nextOccurrence(c.dueDay!)
      return { id: c.id, name: c.name, detail: 'Card payment', amount: c.balance, date, days: daysUntil(date), page: 'cards' }
    })
  const income: DueItem[] = expectedIncome(data).map((i) => {
    const date = parseDate(i.date)
    return { id: i.id, name: i.source, detail: 'Expected income', amount: i.amount, date, days: daysUntil(date), page: 'income', incoming: true }
  })
  const items = [...bills, ...cards, ...income].filter((i) => i.days <= UPCOMING_DAYS).sort((a, b) => a.days - b.days)

  return (
    <div className="card flush">
      <div className="card-heading">
        <h2>Coming up</h2>
        <span className="subtle">Next two weeks</span>
      </div>
      {items.length === 0 ? (
        <p className="subtle" style={{ padding: '0 20px 20px' }}>
          Nothing due in the next two weeks.
        </p>
      ) : (
        items.slice(0, 6).map((item) => {
          const tone = item.incoming ? (item.days < 0 ? 'warning' : '') : dueTone(item.days)
          return (
            <button key={item.id} className="tip" onClick={() => onNavigate(item.page)}>
              <span className="date-chip">
                <span>{shortDate(item.date).split(' ')[0]}</span>
                <strong>{item.date.getDate()}</strong>
              </span>
              <span className="grow">
                <span className="tip-title">{item.name}</span>
                <span className="subtle">{item.detail}</span>
              </span>
              <span className="due-right">
                <span className={`num tip-title ${item.incoming ? 'positive' : ''}`}>
                  {item.incoming ? '+' : ''}
                  {money(item.amount)}
                </span>
                {item.incoming && item.days < 0 ? (
                  <span className="badge warning">Not marked received</span>
                ) : tone ? (
                  <span className={`badge ${tone}`}>{dueLabel(item.days)}</span>
                ) : (
                  <span className="subtle">{item.days === 0 ? 'today' : `in ${item.days} days`}</span>
                )}
              </span>
            </button>
          )
        })
      )}
    </div>
  )
}

function GoalsSummary({ onNavigate }: NavProps) {
  const { data } = useStore()
  const goals = [...data.goals].sort(
    (a, b) => Number(a.saved >= a.target) - Number(b.saved >= b.target) || a.targetDate.localeCompare(b.targetDate)
  )

  return (
    <div className="card flush">
      <div className="card-heading">
        <h2>Goals</h2>
        <button className="link-btn" onClick={() => onNavigate('goals')}>
          {goals.length === 0 ? 'Create one' : 'View all'}
        </button>
      </div>
      {goals.length === 0 ? (
        <p className="subtle" style={{ padding: '0 20px 20px' }}>
          No goals yet. Saving for a car or a trip? Set a target.
        </p>
      ) : (
        <div className="dash-goals">
          {goals.slice(0, 4).map((goal) => {
            const status = goalStatus(goal)
            return (
              <div key={goal.id} className="dash-goal">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="tip-title">{goal.name}</span>
                  <span className={`badge ${statusTone[status]}`}>{statusLabel[status]}</span>
                </div>
                <div className={`progress ${status === 'done' ? 'positive' : ''}`}>
                  <div style={{ width: `${progress(goal) * 100}%` }} />
                </div>
                <div className="row subtle" style={{ justifyContent: 'space-between' }}>
                  <span className="num">
                    {moneyRound(goal.saved)} of {moneyRound(goal.target)}
                  </span>
                  {status !== 'done' && <span className="num">{moneyRound(perMonth(goal))}/mo</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Welcome({ onNavigate }: NavProps) {
  const steps: { title: string; body: string; page: PageId; icon: 'wallet' | 'receipt' | 'bag' | 'target' }[] = [
    { title: 'Add your accounts', body: 'Chequing, savings, credit cards, TFSA, RRSP.', page: 'accounts', icon: 'wallet' },
    { title: 'Add your bills', body: 'Rent, utilities, phone and subscriptions.', page: 'bills', icon: 'receipt' },
    { title: 'Log an expense', body: 'Takes five seconds with quick add.', page: 'expenses', icon: 'bag' },
    { title: 'Set a goal', body: 'A car, a trip, an emergency fund.', page: 'goals', icon: 'target' }
  ]
  return (
    <div className="card">
      <h2>Welcome to Loonie</h2>
      <p className="muted" style={{ margin: '4px 0 20px' }}>
        A calm place for your money. Everything stays on this computer. Start with any of these:
      </p>
      <div className="grid grid-2">
        {steps.map((s) => (
          <button key={s.page} className="welcome-step" onClick={() => onNavigate(s.page)}>
            <span className="tip-icon positive">
              <Icon name={s.icon} size={15} />
            </span>
            <span className="grow">
              <span className="tip-title">{s.title}</span>
              <span className="subtle">{s.body}</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
        ))}
      </div>
    </div>
  )
}
