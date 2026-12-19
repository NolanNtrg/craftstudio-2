import { afterEach, expect, test, vi } from 'vitest'
import { join } from 'node:path'
import { dockImports } from './dock'

afterEach(() => vi.useRealTimers())

test('attend le volet et livre une seule fois le fichier reçu au démarrage', async () => {
  const dock = dockImports()
  const send = vi.fn()
  dock.open(join(import.meta.dirname, '../assets/icon.png'))
  dock.connect(send)
  dock.disconnect()
  await vi.waitFor(() => {
    dock.connect(send)
    expect(send).toHaveBeenCalledOnce()
  })
  dock.connect(send)
  expect(send).toHaveBeenCalledOnce()
  expect(send.mock.calls[0][0].name).toBe('icon.png')
  expect([...send.mock.calls[0][0].bytes.slice(0, 4)]).toEqual([137, 80, 78, 71])
})

test('regroupe les fichiers du même dépôt avant que le volet soit prêt', async () => {
  vi.useFakeTimers()
  const dock = dockImports()
  const send = vi.fn()
  dock.open('a.jpg')
  dock.open('b.png')
  await vi.runAllTimersAsync()
  dock.connect(send)
  dock.connect(send)
  expect(send).toHaveBeenCalledExactlyOnceWith('multiple')
})
