import type { Data, ThemeSetting } from './types'

/** The bridge the preload script exposes on `window.loonie`. */
export interface LoonieApi {
  load(): Promise<Data>
  save(data: Data): Promise<void>
  setTheme(theme: ThemeSetting): Promise<void>
  openDataFolder(): Promise<string>
  setLaunchAtLogin(enabled: boolean): Promise<void>
  previewReminder(): Promise<void>
  /** Called with a page id when the user clicks a reminder notification. Returns an unsubscribe function. */
  onNavigate(callback: (page: string) => void): () => void
}
