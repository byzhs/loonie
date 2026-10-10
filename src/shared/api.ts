import type { Data, ThemeSetting } from './types'

/** The functions the app screens can call, through `window.loonie`. */
export interface LoonieApi {
  load(): Promise<Data>
  save(data: Data): Promise<void>
  setTheme(theme: ThemeSetting): Promise<void>
  openDataFolder(): Promise<string>
  setLaunchAtLogin(enabled: boolean): Promise<void>
  previewReminder(): Promise<void>
  /** Runs when a notification is clicked, with the page to open. Returns a function that stops listening. */
  onNavigate(callback: (page: string) => void): () => void
}
