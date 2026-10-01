import { useEffect, useRef, useState } from 'react'
import { Coin } from './components/Coin'
import { Icon, type IconName } from './components/Icon'
import { creditCards } from './lib/accounts'
import { daysUntil, monthKey, nextOccurrence } from './lib/dates'
import { Accounts } from './pages/Accounts'
import { Bills } from './pages/Bills'
import { Cards } from './pages/Cards'
import { CheckIn } from './pages/CheckIn'
import { Dashboard } from './pages/Dashboard'
import { Expenses } from './pages/Expenses'
import { Goals } from './pages/Goals'
import { Income } from './pages/Income'
import { Settings } from './pages/Settings'
import { DataProvider, useStore } from './store'

export type PageId =
  | 'dashboard'
  | 'accounts'
  | 'cards'
  | 'bills'
  | 'expenses'
  | 'income'
  | 'goals'
  | 'checkin'
  | 'settings'

const nav: { id: PageId; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home' },
  { id: 'accounts', label: 'Accounts', icon: 'wallet' },
  { id: 'cards', label: 'Credit cards', icon: 'card' },
  { id: 'bills', label: 'Bills', icon: 'receipt' },
  { id: 'expenses', label: 'Expenses', icon: 'bag' },
  { id: 'income', label: 'Income', icon: 'income' },
  { id: 'goals', label: 'Goals', icon: 'target' },
  { id: 'checkin', label: 'Check-in', icon: 'calendar' }
]

function Shell() {
  const { data } = useStore()
  const [page, setPage] = useState<PageId>('dashboard')
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    void window.loonie.setTheme(data.settings.theme)
  }, [data.settings.theme])

  // Clicking the monthly reminder notification opens the check-in
  useEffect(() => window.loonie.onOpenCheckIn(() => setPage('checkin')), [])

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [page])

  // Small dot on pages that need attention
  const attention = new Set<PageId>()
  if (creditCards(data).some((c) => c.balance > 0 && c.dueDay && daysUntil(nextOccurrence(c.dueDay)) <= 7)) {
    attention.add('cards')
  }
  if (data.settings.lastCheckIn !== monthKey()) attention.add('checkin')

  const navButton = ({ id, label, icon }: { id: PageId; label: string; icon: IconName }) => (
    <button
      key={id}
      className={`nav-item ${page === id ? 'active' : ''}`}
      aria-current={page === id ? 'page' : undefined}
      onClick={() => setPage(id)}
    >
      <Icon name={icon} />
      {label}
      {attention.has(id) && <span className="nav-badge" aria-label="Needs attention" />}
    </button>
  )

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">
          <Coin />
          Loonie
        </div>
        {nav.map(navButton)}
        <div className="sidebar-spacer" />
        {navButton({ id: 'settings', label: 'Settings', icon: 'sliders' })}
      </nav>
      <main className="main" ref={mainRef}>
        {page === 'dashboard' && <Dashboard onNavigate={setPage} />}
        {page === 'accounts' && <Accounts />}
        {page === 'cards' && <Cards />}
        {page === 'bills' && <Bills />}
        {page === 'expenses' && <Expenses />}
        {page === 'income' && <Income />}
        {page === 'goals' && <Goals />}
        {page === 'checkin' && <CheckIn onFinish={() => setPage('dashboard')} />}
        {page === 'settings' && <Settings />}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  )
}
