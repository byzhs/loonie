import type { ThemeSetting } from '@shared/types'
import { Icon, type IconName } from '@/components/Icon'
import { PageHeader } from '@/components/ui'
import { useStore } from '@/store'

const themes: { value: ThemeSetting; label: string; icon: IconName }[] = [
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' }
]

export function Settings() {
  const { data, update } = useStore()

  return (
    <div className="page">
      <PageHeader title="Settings" />

      <div className="card flush">
        <div className="list-row">
          <div className="grow">
            <h3>Appearance</h3>
            <p className="subtle">System follows your Windows setting.</p>
          </div>
          <div className="segmented" role="radiogroup" aria-label="Theme">
            {themes.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={data.settings.theme === t.value}
                className={data.settings.theme === t.value ? 'active' : ''}
                onClick={() => update((d) => ({ ...d, settings: { ...d.settings, theme: t.value } }))}
              >
                <Icon name={t.icon} size={15} />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="list-row">
          <div className="grow">
            <h3>Start with Windows</h3>
            <p className="subtle">
              Opens Loonie minimized when you sign in, so the monthly check-in reminder can reach you on the 1st.
            </p>
          </div>
          <button
            className="toggle"
            role="switch"
            aria-checked={data.settings.launchAtLogin}
            aria-label="Start with Windows"
            onClick={() => {
              const enabled = !data.settings.launchAtLogin
              void window.loonie.setLaunchAtLogin(enabled)
              update((d) => ({ ...d, settings: { ...d.settings, launchAtLogin: enabled } }))
            }}
          />
        </div>

        <div className="list-row">
          <div className="grow">
            <h3>Monthly reminder</h3>
            <p className="subtle">
              A notification on the 1st of each month, or the first time you open Loonie that month.
            </p>
          </div>
          <button className="btn" onClick={() => window.loonie.previewReminder()}>
            Preview
          </button>
        </div>

        <div className="list-row">
          <div className="grow">
            <h3>Your data</h3>
            <p className="subtle">Everything is stored only on this computer, in a single file.</p>
          </div>
          <button className="btn" onClick={() => window.loonie.openDataFolder()}>
            <Icon name="folder" size={16} />
            Open folder
          </button>
        </div>
      </div>
    </div>
  )
}
