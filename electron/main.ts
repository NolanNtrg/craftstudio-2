import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'

function createWindow() {
  const window = new BrowserWindow({
    width: 1100,
    height: 780,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })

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
  createWindow()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
