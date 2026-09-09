import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { defaultData, normalizeData, type Data } from '../shared/types'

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
    // Keep the unreadable file aside instead of overwriting it
    const backup = join(dataDir(), `data.unreadable-${Date.now()}.json`)
    await fs.rename(dataFile(), backup)
    console.error(`data.json could not be parsed; moved to ${backup}`)
    return defaultData()
  }
}

let queue: Promise<void> = Promise.resolve()

/** Writes are serialized and atomic (temp file + rename) so a crash never leaves half a file. */
export function saveData(data: Data): Promise<void> {
  queue = queue.then(async () => {
    await fs.mkdir(dataDir(), { recursive: true })
    const tmp = dataFile() + '.tmp'
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
    await fs.rename(tmp, dataFile())
  })
  return queue
}
