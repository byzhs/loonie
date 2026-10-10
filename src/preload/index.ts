import { contextBridge, ipcRenderer } from 'electron'
import type { LoonieApi } from '../shared/api'

// Only these functions are shared with the app screens. Nothing else from Electron is exposed.
const api: LoonieApi = {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  openDataFolder: () => ipcRenderer.invoke('data:open-folder'),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke('app:set-launch-at-login', enabled),
  previewReminder: () => ipcRenderer.invoke('checkin:preview-reminder'),
  onNavigate: (callback) => {
    const listener = (_e: Electron.IpcRendererEvent, page: string): void => callback(page)
    ipcRenderer.on('nav:open', listener)
    return () => ipcRenderer.removeListener('nav:open', listener)
  }
}

contextBridge.exposeInMainWorld('loonie', api)
