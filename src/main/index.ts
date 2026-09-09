import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron'
import type { Data, ThemeSetting } from '../shared/types'
import { dataDir, loadData, saveData } from './store'

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'Loonie',
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#151513' : '#f7f6f3',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true
    }
  })

  win.once('ready-to-show', () => win.show())

  // Open external links in the browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

ipcMain.handle('data:load', () => loadData())
ipcMain.handle('data:save', (_e, data: Data) => saveData(data))
ipcMain.handle('theme:set', (_e, theme: ThemeSetting) => {
  nativeTheme.themeSource = theme
})
ipcMain.handle('data:open-folder', () => shell.openPath(dataDir()))

app.setAppUserModelId('com.loonie.app')

app.whenReady().then(async () => {
  // Apply the saved theme before the window appears to avoid a flash
  const data = await loadData()
  nativeTheme.themeSource = data.settings.theme

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
