import { contextBridge, ipcRenderer } from 'electron'
import type { UpdateAPI, UpdateState } from './update-api.js'

const updates: UpdateAPI = {
  subscribe(listener) {
    const receive = (_event: Electron.IpcRendererEvent, state: UpdateState) => listener(state)
    ipcRenderer.on('updates:state', receive)
    ipcRenderer.send('updates:read')
    return () => {
      ipcRenderer.off('updates:state', receive)
    }
  },
  install: () => ipcRenderer.invoke('updates:install'),
  check: () => ipcRenderer.invoke('updates:check'),
}
contextBridge.exposeInMainWorld('updates', updates)
