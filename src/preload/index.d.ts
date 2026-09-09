import type { LoonieApi } from '../shared/api'

declare global {
  interface Window {
    loonie: LoonieApi
  }
}
