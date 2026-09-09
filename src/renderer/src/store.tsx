import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Data } from '@shared/types'

interface Store {
  data: Data
  /** Apply a change and persist it to disk. */
  update: (change: (data: Data) => Data) => void
}

const StoreContext = createContext<Store | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const current = useRef<Data | null>(null)

  useEffect(() => {
    window.loonie.load().then((loaded) => {
      current.current = loaded
      setData(loaded)
    })
  }, [])

  const update = useCallback((change: (data: Data) => Data) => {
    if (!current.current) return
    const next = change(current.current)
    current.current = next
    setData(next)
    void window.loonie.save(next)
  }, [])

  if (!data) return null
  return <StoreContext.Provider value={{ data, update }}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside DataProvider')
  return store
}

export const newId = (): string => crypto.randomUUID()
