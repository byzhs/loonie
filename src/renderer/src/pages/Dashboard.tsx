import type { PageId } from '@/App'
import { ContributionPrompts } from '@/components/ContributionPrompts'
import { Icon } from '@/components/Icon'
import { PlanAhead } from '@/components/PlanAhead'
import { Suggestions } from '@/components/Suggestions'
import { PageHeader } from '@/components/ui'
import { creditCards, totals } from '@/lib/accounts'
import { upcomingBills } from '@/lib/bills'
import { daysUntil, dueLabel, dueTone, monthKey, nextOccurrence, shortDate } from '@/lib/dates'
import { monthLabel, monthlyAverage, monthProgress, monthTotal } from '@/lib/expenses'
import { money, moneyRound, parseDate, percent } from '@/lib/format'
import { goalStatus, perMonth, progress, statusLabel, statusTone } from '@/lib/goals'
import { expectedIncome } from '@/lib/income'
import { nextPlanDate } from '@/lib/investments'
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
  // A brand new user sees the welcome screen instead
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

          <ContributionPrompts />

          <PlanAhead onNavigate={onNavigate} />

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
  const investing: DueItem[] = data.investments.flatMap((inv) => {
    const date = nextPlanDate(inv)
    if (!date || !inv.plan) return []
    const name = data.accounts.find((a) => a.id === inv.accountId)?.name ?? 'Investment'
    return [{ id: inv.id, name, detail: 'Planned investment', amount: inv.plan.amount, date, days: daysUntil(date), page: 'investments' }]
  })
  const items = [...bills, ...cards, ...income, ...investing]
    .filter((i) => i.days <= UPCOMING_DAYS)
    .sort((a, b) => a.days - b.days)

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
                {item.days < 0 ? (
                  <span className="badge warning">{item.incoming ? 'Not marked received' : 'Waiting to confirm'}</span>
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
