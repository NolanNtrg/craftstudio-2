import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('craftStudio', {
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
