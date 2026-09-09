import { contextBridge, ipcRenderer } from 'electron'
import type { LoonieApi } from '../shared/api'

const api: LoonieApi = {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  openDataFolder: () => ipcRenderer.invoke('data:open-folder')
}

contextBridge.exposeInMainWorld('loonie', api)
