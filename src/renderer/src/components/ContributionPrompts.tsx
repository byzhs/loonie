import { useState } from 'react'
import type { Investment } from '@shared/types'
import { dueContributions, investmentName } from '@shared/investments'
import { money } from '@/lib/format'
import { confirmPlanned, skipPlanned, snoozePlanned } from '@/lib/investments'
import { ContributionForm } from '@/pages/Investments'
import { useStore } from '@/store'
import { Icon } from './Icon'

/** "Did you put $200 into your TFSA?" for each planned contribution that's due. */
export function ContributionPrompts() {
  const { data, update } = useStore()
  const [confirming, setConfirming] = useState<Investment | null>(null)
  const due = dueContributions(data)
  if (due.length === 0 && !confirming) return null

  return (
    <>
      {due.map(({ investment }) => {
        const name = investmentName(data, investment)
        return (
          <div key={investment.id} className="banner">
            <Icon name="chart" size={20} />
            <div className="grow">
              <h3>
                Did you put {money(investment.plan!.amount)} into your {name}?
              </h3>
              <p className="subtle">Your monthly plan. Confirm it and Loonie updates both balances.</p>
            </div>
            <button className="btn" onClick={() => update((d) => snoozePlanned(d, investment))}>
              Later
            </button>
            <button className="btn" onClick={() => update((d) => skipPlanned(d, investment))}>
              Skip this month
            </button>
            <button className="btn primary" onClick={() => setConfirming(investment)}>
              <Icon name="check" size={16} />
              Yes, done
            </button>
          </div>
        )
      })}
      {confirming && (
        <ContributionForm
          investment={confirming}
          title={`Put into ${investmentName(data, confirming)}`}
          defaultAmount={confirming.plan?.amount}
          onSave={(c) => update((d) => confirmPlanned(d, confirming, c))}
          onClose={() => setConfirming(null)}
        />
      )}
    </>
  )
}
