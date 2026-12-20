import type { DockImage } from './dock-api.js'
import { contextBridge, ipcRenderer, webUtils } from 'electron'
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

contextBridge.exposeInMainWorld('craftStudio', {
  onDockImage(listener: (image: DockImage) => void) {
    const receive = (_event: Electron.IpcRendererEvent, image: DockImage) => listener(image)
    ipcRenderer.on('dock-image', receive)
    ipcRenderer.send('dock-ready')
    return () => {
      ipcRenderer.off('dock-image', receive)
    }
  },
  savePng: (source: File, png: Uint8Array, dockPath?: string) =>
    ipcRenderer.invoke(
      'save-png',
      source.name,
      webUtils.getPathForFile(source) || dockPath || '',
      png,
    ),
  saveSvg: (source: File, svg: string) =>
    ipcRenderer.invoke('save-svg', source.name, webUtils.getPathForFile(source), svg),
})

contextBridge.exposeInMainWorld('audioTools', {
  verify: (url: string) => ipcRenderer.invoke('audio-verify', url),
  download: (id: string) => ipcRenderer.invoke('audio-download', id),
  cancel: () => ipcRenderer.send('audio-cancel'),
  reveal: () => ipcRenderer.send('audio-reveal'),
  subscribe: (listener: (value: unknown) => void) => {
    const receive = (_: unknown, value: unknown) => listener(value)
    ipcRenderer.on('audio-progress', receive)
    return () => {
      ipcRenderer.off('audio-progress', receive)
    }
  },
})
