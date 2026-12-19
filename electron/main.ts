import { registerAudio } from './audioIpc.js'
import { saveSvg } from './saveSvg.js'
import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'

function createWindow() {
  const window = new BrowserWindow({
    show: false,
    width: 1000,
    minWidth: 1000,
    height: 725,
    minHeight: 725,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })

  window.webContents.ipc.handle('save-svg', (event, name, sourcePath, svg) => {
    if (event.senderFrame !== window.webContents.mainFrame) throw new Error('Cadre invalide.')
    return saveSvg(window, name, sourcePath, svg)
  })

  registerAudio(window)
  window.once('ready-to-show', () => window.show())

  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  const devUrl = !app.isPackaged && process.env.VITE_DEV_SERVER_URL
  if (devUrl) void window.loadURL(devUrl)
  else void window.loadFile(join(app.getAppPath(), 'dist/index.html'))
}

app.whenReady().then(() => {
  if (!app.isPackaged) app.dock?.setIcon(join(app.getAppPath(), 'assets/icon.png'))
  createWindow()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
