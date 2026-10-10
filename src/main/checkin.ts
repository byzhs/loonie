import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, Notification, powerMonitor } from 'electron'
import { dueContributions, investmentName, monthKeyOf } from '../shared/investments'
import { dataDir, loadData } from './store'

const CHECK_EVERY_MS = 30 * 60 * 1000
const cad = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })
const reminderFile = (): string => join(dataDir(), 'reminder.json')

/** Remembers which reminders were already shown, so each one appears only once. */
interface ReminderState {
  /** Month of the last check-in reminder, like 2026-10. */
  month?: string
  /** For each investment, the month of its last reminder. */
  contributions?: Record<string, string>
}

async function readState(): Promise<ReminderState> {
  try {
    return JSON.parse(await fs.readFile(reminderFile(), 'utf8'))
  } catch {
    return {}
  }
}

// Keep a reference to each notification. Otherwise Windows can lose the click.
const shown = new Set<Notification>()

function notify(getWindow: () => BrowserWindow | null, title: string, body: string, page: string): void {
  if (!Notification.isSupported()) return
  const notification = new Notification({ title, body })
  shown.add(notification)
  notification.on('click', () => {
    shown.delete(notification)
    const win = getWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
    win.webContents.send('nav:open', page)
  })
  notification.on('close', () => shown.delete(notification))
  notification.show()
}

export function showCheckInReminder(getWindow: () => BrowserWindow | null): void {
  notify(
    getWindow,
    'Time for your monthly check-in',
    'Update your balances and review your bills. It takes about two minutes.',
    'checkin'
  )
}

/**
 * Checks every 30 minutes and when the computer wakes up.
 * Shows the check-in reminder once a month, on the 1st or the first time
 * Loonie is open that month. Also asks about each planned investment on its day.
 */
export function startCheckInReminders(getWindow: () => BrowserWindow | null): void {
  const check = async (): Promise<void> => {
    const now = new Date()
    const month = monthKeyOf(now)
    const data = await loadData()
    const state = await readState()
    let changed = false

    if (data.settings.lastCheckIn !== month && state.month !== month) {
      showCheckInReminder(getWindow)
      state.month = month
      changed = true
    }

    const notified = { ...state.contributions }
    const due = dueContributions(data, now).filter(({ investment }) => notified[investment.id] !== month)
    if (due.length === 1) {
      const { investment } = due[0]
      notify(
        getWindow,
        `Did you put ${cad.format(investment.plan!.amount)} into your ${investmentName(data, investment)}?`,
        'Confirm it in Loonie and your balances update automatically.',
        'investments'
      )
    } else if (due.length > 1) {
      notify(
        getWindow,
        `${due.length} investment contributions to confirm`,
        due.map(({ investment }) => investmentName(data, investment)).join(', '),
        'investments'
      )
    }
    if (due.length > 0) {
      for (const { investment } of due) notified[investment.id] = month
      state.contributions = notified
      changed = true
    }

    if (changed) await fs.writeFile(reminderFile(), JSON.stringify(state), 'utf8')
  }

  const safeCheck = (): void => {
    check().catch((err) => console.error('Reminder check failed', err))
  }

  safeCheck()
  setInterval(safeCheck, CHECK_EVERY_MS)
  powerMonitor.on('resume', safeCheck)
}
