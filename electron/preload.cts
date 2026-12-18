import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('craftStudio', {
  saveSvg: (source: File, svg: string) =>
    ipcRenderer.invoke('save-svg', source.name, webUtils.getPathForFile(source), svg),
})
