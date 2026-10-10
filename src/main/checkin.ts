import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, Notification, powerMonitor } from 'electron'
import { dueContributions, investmentName, monthKeyOf } from '../shared/investments'
import { dataDir, loadData } from './store'

const CHECK_EVERY_MS = 30 * 60 * 1000
const cad = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })
const reminderFile = (): string => join(dataDir(), 'reminder.json')

/** What has already been notified, so each reminder appears once. */
interface ReminderState {
  /** YYYY-MM of the last check-in reminder */
  month?: string
  /** Investment id → YYYY-MM of the last contribution reminder */
  contributions?: Record<string, string>
}

async function readState(): Promise<ReminderState> {
  try {
    return JSON.parse(await fs.readFile(reminderFile(), 'utf8'))
  } catch {
    return {}
  }
}

// Keep references so notifications (and their click handlers) aren't garbage-collected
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
 * Remind once per month about the check-in (on the 1st, or the first time
 * Loonie runs that month, unless it's done), and once per planned investment
 * contribution when its day comes.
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
