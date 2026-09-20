import { contextBridge, ipcRenderer } from 'electron'
import type { LoonieApi } from '../shared/api'

const api: LoonieApi = {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  openDataFolder: () => ipcRenderer.invoke('data:open-folder'),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke('app:set-launch-at-login', enabled),
  previewReminder: () => ipcRenderer.invoke('checkin:preview-reminder'),
  onOpenCheckIn: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on('checkin:open', listener)
    return () => ipcRenderer.removeListener('checkin:open', listener)
  }
}

contextBridge.exposeInMainWorld('loonie', api)
