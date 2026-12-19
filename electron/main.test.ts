import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'

it('sonde à la création de fenêtre et transmet le résultat même après une réponse rapide', async () => {
  const app = Object.assign(new EventEmitter(), {
    whenReady: async () => {},
    isPackaged: true,
    getAppPath: () => '/test/Contents/Resources/app.asar',
    getVersion: () => '1.9.0',
  })
  const windows: BrowserWindow[] = []
  class BrowserWindow extends EventEmitter {
    static getAllWindows = () => windows
    webContents = {
      ipc: { handle: vi.fn(), on: vi.fn() },
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
      send: vi.fn(),
    }
    loadFile = vi.fn()
    constructor() {
      super()
      windows.push(this)
    }
  }
  const ipcMain = Object.assign(new EventEmitter(), { handle: vi.fn() })
  const probe = vi.fn(async () => ({ version: '1.10.0', publishedAt: '2026-12-18T15:00:00.000Z' }))
  vi.doMock('electron', () => ({ app, ipcMain, BrowserWindow }))
  vi.doMock('node:fs', () => ({ existsSync: () => true }))
  vi.doMock('./updates.js', async (original) => ({
    ...(await original<typeof import('./updates')>()),
    probe,
  }))
  vi.stubGlobal(
    'process',
    Object.create(process, {
      platform: { value: 'darwin' },
      resourcesPath: { value: '/test/Contents/Resources' },
    }),
  )
  try {
    await import('./main')
    await vi.waitFor(() =>
      expect(windows[0].webContents.send).toHaveBeenCalledWith(
        'updates:state',
        expect.objectContaining({ status: 'available' }),
      ),
    )
    const reply = vi.fn()
    ipcMain.emit('updates:read', { reply })
    expect(reply).toHaveBeenCalledWith(
      'updates:state',
      expect.objectContaining({ version: '1.10.0' }),
    )
    app.emit('activate')
    expect(probe).toHaveBeenCalledTimes(1)
    windows.length = 0
    app.emit('activate')
    expect(probe).toHaveBeenCalledTimes(2)
    expect(probe).toHaveBeenCalledWith('/test')
  } finally {
    vi.unstubAllGlobals()
  }
})
