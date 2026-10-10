import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { defaultData, normalizeData, type Data } from '../shared/types'

// Everything is saved in one JSON file in the user's app data folder
export const dataDir = (): string => app.getPath('userData')
const dataFile = (): string => join(dataDir(), 'data.json')

export async function loadData(): Promise<Data> {
  let raw: string
  try {
    raw = await fs.readFile(dataFile(), 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return defaultData()
    throw err
  }
  try {
    return normalizeData(JSON.parse(raw))
  } catch {
    // If the file is broken, keep a copy instead of overwriting it
    const backup = join(dataDir(), `data.unreadable-${Date.now()}.json`)
    await fs.rename(dataFile(), backup)
    console.error(`data.json could not be parsed; moved to ${backup}`)
    return defaultData()
  }
}

let queue: Promise<void> = Promise.resolve()

/**
 * Saves one at a time. Each save goes to a temp file first and then replaces
 * the real file, so a crash can never leave a half-written file.
 */
export function saveData(data: Data): Promise<void> {
  queue = queue.then(async () => {
    await fs.mkdir(dataDir(), { recursive: true })
    const tmp = dataFile() + '.tmp'
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
    await fs.rename(tmp, dataFile())
  })
  return queue
}
