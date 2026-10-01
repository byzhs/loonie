import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron'
import type { Data, ThemeSetting } from '../shared/types'
import { showCheckInReminder, startCheckInReminders } from './checkin'
import { dataDir, loadData, saveData } from './store'

// Started by Windows at sign-in: open minimized instead of in your face
const startHidden = process.argv.includes('--hidden')

let mainWindow: BrowserWindow | null = null

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'Loonie',
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#151513' : '#f7f6f3',
    // The installed app uses the icon embedded in Loonie.exe; in development, use the source PNG
    ...(app.isPackaged ? {} : { icon: join(app.getAppPath(), 'build/icon.png') }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true
    }
  })

  win.once('ready-to-show', () => (startHidden ? win.minimize() : win.show()))
  win.on('closed', () => {
    mainWindow = null
  })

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
  return win
}

ipcMain.handle('data:load', () => loadData())
ipcMain.handle('data:save', (_e, data: Data) => saveData(data))
ipcMain.handle('theme:set', (_e, theme: ThemeSetting) => {
  nativeTheme.themeSource = theme
})
ipcMain.handle('data:open-folder', () => shell.openPath(dataDir()))
ipcMain.handle('app:set-launch-at-login', (_e, enabled: boolean) => {
  app.setLoginItemSettings({ openAtLogin: enabled, args: ['--hidden'] })
})
ipcMain.handle('checkin:preview-reminder', () => showCheckInReminder(() => mainWindow))

// Only one Loonie at a time; a second launch focuses the existing window
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })

  app.setAppUserModelId('com.loonie.app')

  app.whenReady().then(async () => {
    // Apply the saved theme before the window appears to avoid a flash
    const data = await loadData()
    nativeTheme.themeSource = data.settings.theme

    mainWindow = createWindow()
    mainWindow.webContents.once('did-finish-load', () => startCheckInReminders(() => mainWindow))

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
