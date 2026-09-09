import type { Data, ThemeSetting } from './types'

/** The bridge the preload script exposes on `window.loonie`. */
export interface LoonieApi {
  load(): Promise<Data>
  save(data: Data): Promise<void>
  setTheme(theme: ThemeSetting): Promise<void>
  openDataFolder(): Promise<string>
}
