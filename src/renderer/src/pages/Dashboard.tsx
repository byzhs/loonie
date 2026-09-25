import type { PageId } from '@/App'
import { Icon } from '@/components/Icon'
import { Suggestions } from '@/components/Suggestions'
import { PageHeader } from '@/components/ui'
import { monthKey } from '@/lib/dates'
import { monthLabel } from '@/lib/expenses'
import { useStore } from '@/store'

export function Dashboard({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { data } = useStore()
  const today = new Date().toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  })
  const checkInDue = data.settings.lastCheckIn !== monthKey()

  return (
    <div className="page">
      <PageHeader title="Good to see you" subtitle={today} />

      {checkInDue && (
        <div className="banner">
          <Icon name="calendar" size={20} />
          <div className="grow">
            <h3>Time for your {monthLabel(monthKey()).split(' ')[0]} check-in</h3>
            <p className="subtle">Update balances and review bills. About two minutes.</p>
          </div>
          <button className="btn primary" onClick={() => onNavigate('checkin')}>
            Start
          </button>
        </div>
      )}

      <Suggestions onNavigate={onNavigate} />
    </div>
  )
}
