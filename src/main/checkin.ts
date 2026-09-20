import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, Notification, powerMonitor } from 'electron'
import { dataDir, loadData } from './store'

const CHECK_EVERY_MS = 30 * 60 * 1000
const reminderFile = (): string => join(dataDir(), 'reminder.json')

const monthKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

async function lastRemindedMonth(): Promise<string | undefined> {
  try {
    return JSON.parse(await fs.readFile(reminderFile(), 'utf8')).month
  } catch {
    return undefined
  }
}

// Keep a reference so the notification (and its click handler) isn't garbage-collected
let current: Notification | null = null

export function showCheckInReminder(getWindow: () => BrowserWindow | null): void {
  if (!Notification.isSupported()) return
  current = new Notification({
    title: 'Time for your monthly check-in',
    body: 'Update your balances and review your bills. It takes about two minutes.'
  })
  current.on('click', () => {
    const win = getWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
    win.webContents.send('checkin:open')
  })
  current.show()
}

/**
 * Remind once per month: on the 1st, or the first time Loonie is running
 * that month, unless the check-in is already done.
 */
export function startCheckInReminders(getWindow: () => BrowserWindow | null): void {
  const check = async (): Promise<void> => {
    const month = monthKey(new Date())
    const data = await loadData()
    if (data.settings.lastCheckIn === month) return
    if ((await lastRemindedMonth()) === month) return
    showCheckInReminder(getWindow)
    await fs.writeFile(reminderFile(), JSON.stringify({ month }), 'utf8')
  }

  const safeCheck = (): void => {
    check().catch((err) => console.error('Check-in reminder failed', err))
  }

  safeCheck()
  setInterval(safeCheck, CHECK_EVERY_MS)
  powerMonitor.on('resume', safeCheck)
}
