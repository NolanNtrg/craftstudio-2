import type { UpdateAPI } from '../electron/update-api'
declare global {
  interface Window {
    updates?: UpdateAPI
  }
}
