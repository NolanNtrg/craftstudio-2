import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { existsSync } from 'node:fs'
import { registerAudio } from './audioIpc.js'
import { savePng, saveSvg } from './saveImage.js'
import { join } from 'node:path'
import { createUpdates, installUpdate, probe, sparklePath } from './updates.js'
import { dockImports } from './dock.js'

const dock = dockImports()
let openWindow: (() => void) | undefined

app.on('open-file', (event, path) => {
  event.preventDefault()
  dock.open(path)
  if (!openWindow) return
  const window = BrowserWindow.getAllWindows()[0]
  if (!window) {
    openWindow()
    return
  }
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
})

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

  window.webContents.ipc.on('dock-ready', (event) => {
    if (event.senderFrame !== window.webContents.mainFrame) return
    dock.connect((image) => window.webContents.send('dock-image', image))
  })
  window.webContents.on('did-start-loading', dock.disconnect)
  window.on('closed', dock.disconnect)
  window.webContents.ipc.handle('save-png', (event, name, sourcePath, png) => {
    if (event.senderFrame !== window.webContents.mainFrame) throw new Error('Cadre invalide.')
    return savePng(window, name, sourcePath, png)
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
  openWindow = () => {
    if (!BrowserWindow.getAllWindows().length) createWindow(updates)
  }
  openWindow()
  app.on('activate', openWindow)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
