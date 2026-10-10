import type { PageId } from '@/App'
import { CASH_TYPE_IDS } from '@shared/types'
import { formatDate, money, moneyRound, parseDate, toIso } from '@/lib/format'
import { runway } from '@/lib/income'
import { plan, planPeriods, type PlanLine } from '@/lib/plan'
import { useStore } from '@/store'

const MAX_DETAIL = 4

function detail(lines: PlanLine[]): string {
  const parts = lines.slice(0, MAX_DETAIL).map((l) => (l.count > 1 ? `${l.label} ×${l.count}` : l.label))
  if (lines.length > MAX_DETAIL) parts.push(`+${lines.length - MAX_DETAIL} more`)
  return parts.join(' · ')
}

function duration(days: number): string {
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'}`
  if (days < 60) return `${Math.round(days / 7)} weeks`
  return `${Math.round(days / 30.44)} months`
}

/**
 * Shows how much is left for everyday spending until a date you pick:
 * money now + income on the way − bills and planned investing.
 */
export function PlanAhead({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { data, update } = useStore()
  if (!data.accounts.some((a) => CASH_TYPE_IDS.includes(a.typeId))) return null

  const periods = planPeriods(data)
  const tomorrow = toIso(new Date(Date.now() + 24 * 60 * 60 * 1000))
  const customDate = data.settings.planCustomDate && data.settings.planCustomDate >= tomorrow ? data.settings.planCustomDate : null
  const selectedId =
    data.settings.planPeriod === 'custom' && customDate
      ? 'custom'
      : periods.find((p) => p.id === data.settings.planPeriod)?.id ?? periods[0].id
  const selected = periods.find((p) => p.id === selectedId)
  const end = selected?.end ?? parseDate(customDate!)
  const p = plan(data, end)
  const usualMonthly = runway(data)?.monthlySpending ?? 0
  const afterUsual = p.usualTotal !== null ? p.left - p.usualTotal : null

  const choose = (planPeriod: string, planCustomDate?: string) =>
    update((d) => ({ ...d, settings: { ...d.settings, planPeriod, ...(planCustomDate ? { planCustomDate } : {}) } }))

  return (
    <div className="card">
      <div className="dash-heading">
        <span className="stat-label">Plan ahead</span>
        <button className="link-btn" onClick={() => onNavigate('income')}>
          Income
        </button>
      </div>

      <div className="plan-periods">
        <div className="segmented" role="radiogroup" aria-label="Plan until">
          {periods.map((period) => (
            <button
              key={period.id}
              role="radio"
              aria-checked={selectedId === period.id}
              className={selectedId === period.id ? 'active' : ''}
              onClick={() => choose(period.id)}
            >
              {period.label}
            </button>
          ))}
          <button
            role="radio"
            aria-checked={selectedId === 'custom'}
            className={selectedId === 'custom' ? 'active' : ''}
            onClick={() => choose('custom', customDate ?? toIso(end))}
          >
            Pick a date
          </button>
        </div>
        {selectedId === 'custom' && (
          <input
            className="input plan-date"
            type="date"
            aria-label="Plan until date"
            min={tomorrow}
            value={customDate ?? ''}
            onChange={(e) => e.target.value && e.target.value >= tomorrow && choose('custom', e.target.value)}
          />
        )}
      </div>

      <p className="muted plan-window">
        Until {formatDate(toIso(p.end))} · {duration(p.days)}
      </p>

      <div className="ledger num">
        <div className="ledger-row">
          <span>
            Money you have now
            <small>Chequing, savings and cash, minus credit card balances</small>
          </span>
          <span>{money(p.available)}</span>
        </div>
        <div className="ledger-row">
          <span>
            + Income expected before then
            <small>{p.income.length > 0 ? detail(p.income) : 'None expected in this period'}</small>
          </span>
          <span className="positive">+{money(p.incomeTotal)}</span>
        </div>
        <div className="ledger-row">
          <span>
            − Bills before then
            <small>{p.bills.length > 0 ? detail(p.bills) : 'No bills due in this period'}</small>
          </span>
          <span>−{money(p.billsTotal)}</span>
        </div>
        {data.investments.some((i) => i.plan) && (
          <div className="ledger-row">
            <span>
              − Planned investing
              <small>{p.investing.length > 0 ? detail(p.investing) : 'None in this period'}</small>
            </span>
            <span>−{money(p.investingTotal)}</span>
          </div>
        )}
        <div className="ledger-row ledger-total">
          <span>= Left for everything else</span>
          <span className={p.left < 0 ? 'negative' : ''}>{money(p.left)}</span>
        </div>
      </div>

      <div className="runway-note">
        {p.left < 0 ? (
          <span>
            <span className="badge negative">Short by {moneyRound(-p.left)}</span> What's going out before{' '}
            {formatDate(toIso(p.end)).replace(/, \d{4}$/, '')} adds up to more than you'll have.
          </span>
        ) : (
          <span>
            {p.days >= 14 ? (
              <>
                That's about <strong>{moneyRound(p.perWeek)} a week</strong>
                {p.days >= 45 && <> ({moneyRound(p.perMonth)} a month)</>} for groceries, eating out, transport and fun.
              </>
            ) : (
              <>That's what you have for groceries, eating out, transport and fun until then.</>
            )}
          </span>
        )}
        {afterUsual !== null && p.left >= 0 && (
          <p className="subtle" style={{ marginTop: 6 }}>
            At your usual spending ({moneyRound(usualMonthly)} a month){' '}
            {afterUsual >= 0 ? (
              <>you'd still have about {moneyRound(afterUsual)} left.</>
            ) : (
              <>
                you'd be <span className="negative">short by about {moneyRound(-afterUsual)}</span>.
              </>
            )}
          </p>
        )}
        {afterUsual === null && (
          <p className="subtle" style={{ marginTop: 6 }}>
            Log your expenses for a few weeks and Loonie will compare this with your usual spending.
          </p>
        )}
      </div>
    </div>
  )
}
