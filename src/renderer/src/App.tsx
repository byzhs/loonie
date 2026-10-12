import { useEffect, useRef, useState } from 'react'
import { Coin } from './components/Coin'
import { Icon, type IconName } from './components/Icon'
import { dueContributions } from '@shared/investments'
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
import { Investments } from './pages/Investments'
import { Settings } from './pages/Settings'
import { Transactions } from './pages/Transactions'
import { DataProvider, useStore } from './store'

export type PageId =
  | 'dashboard'
  | 'transactions'
  | 'accounts'
  | 'cards'
  | 'bills'
  | 'expenses'
  | 'income'
  | 'investments'
  | 'goals'
  | 'checkin'
  | 'settings'

// Sidebar pages, in order
const nav: { id: PageId; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home' },
  { id: 'transactions', label: 'Transactions', icon: 'list' },
  { id: 'accounts', label: 'Accounts', icon: 'wallet' },
  { id: 'cards', label: 'Credit cards', icon: 'card' },
  { id: 'bills', label: 'Bills', icon: 'receipt' },
  { id: 'expenses', label: 'Expenses', icon: 'bag' },
  { id: 'income', label: 'Income', icon: 'income' },
  { id: 'investments', label: 'Investments', icon: 'chart' },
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

  // Clicking a reminder notification opens the page it's about
  useEffect(
    () =>
      window.loonie.onNavigate((target) => {
        if (nav.some((n) => n.id === target)) setPage(target as PageId)
      }),
    []
  )

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [page])

  // Show a small dot next to pages that need your attention
  const attention = new Set<PageId>()
  if (creditCards(data).some((c) => c.balance > 0 && c.dueDay && daysUntil(nextOccurrence(c.dueDay)) <= 7)) {
    attention.add('cards')
  }
  if (data.settings.lastCheckIn !== monthKey()) attention.add('checkin')
  if (dueContributions(data).length > 0) attention.add('investments')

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
        {page === 'transactions' && <Transactions />}
        {page === 'accounts' && <Accounts />}
        {page === 'cards' && <Cards />}
        {page === 'bills' && <Bills />}
        {page === 'expenses' && <Expenses />}
        {page === 'income' && <Income />}
        {page === 'investments' && <Investments />}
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
