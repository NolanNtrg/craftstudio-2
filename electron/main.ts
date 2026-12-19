import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { existsSync } from 'node:fs'
import { registerAudio } from './audioIpc.js'
import { saveSvg } from './saveSvg.js'
import { join } from 'node:path'
import { createUpdates, installUpdate, probe, sparklePath } from './updates.js'

function createWindow(updates: ReturnType<typeof createUpdates>) {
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

  void updates.check()
  const devUrl = !app.isPackaged && process.env.VITE_DEV_SERVER_URL
  if (devUrl) void window.loadURL(devUrl)
  else void window.loadFile(join(app.getAppPath(), 'dist/index.html'))
}

app.whenReady().then(() => {
  if (!app.isPackaged) app.dock?.setIcon(join(app.getAppPath(), 'assets/icon.png'))
  const bundle = join(process.resourcesPath, '../..')
  const enabled = app.isPackaged && process.platform === 'darwin' && existsSync(sparklePath(bundle))
  const updates = createUpdates(
    app.getVersion(),
    enabled ? () => probe(bundle) : undefined,
    (state) => {
      for (const window of BrowserWindow.getAllWindows())
        window.webContents.send('updates:state', state)
    },
    enabled ? () => installUpdate(bundle) : undefined,
  )
  ipcMain.on('updates:read', (event) => event.reply('updates:state', updates.read()))
  ipcMain.handle('updates:install', () => updates.install())
  ipcMain.handle('updates:check', () => updates.check())
  createWindow(updates)
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow(updates)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
