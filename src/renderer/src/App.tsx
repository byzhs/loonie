import { useEffect, useState } from 'react'
import { Icon, type IconName } from './components/Icon'
import { Accounts } from './pages/Accounts'
import { Dashboard } from './pages/Dashboard'
import { Settings } from './pages/Settings'
import { DataProvider, useStore } from './store'

export type PageId = 'dashboard' | 'accounts' | 'settings'

const nav: { id: PageId; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home' },
  { id: 'accounts', label: 'Accounts', icon: 'wallet' }
]

function Shell() {
  const { data } = useStore()
  const [page, setPage] = useState<PageId>('dashboard')

  useEffect(() => {
    void window.loonie.setTheme(data.settings.theme)
  }, [data.settings.theme])

  const navButton = ({ id, label, icon }: { id: PageId; label: string; icon: IconName }) => (
    <button
      key={id}
      className={`nav-item ${page === id ? 'active' : ''}`}
      aria-current={page === id ? 'page' : undefined}
      onClick={() => setPage(id)}
    >
      <Icon name={icon} />
      {label}
    </button>
  )

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">
          <span className="brand-mark" />
          Loonie
        </div>
        {nav.map(navButton)}
        <div className="sidebar-spacer" />
        {navButton({ id: 'settings', label: 'Settings', icon: 'sliders' })}
      </nav>
      <main className="main">
        {page === 'dashboard' && <Dashboard />}
        {page === 'accounts' && <Accounts />}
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
