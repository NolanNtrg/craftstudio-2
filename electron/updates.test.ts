import { expect, it, vi } from 'vitest'
import { createUpdates } from './updates'

const publishedAt = '2026-12-18T15:00:00.000Z'

it('partage la vérification et conserve le résultat pour une interface chargée plus tard', async () => {
  const notify = vi.fn()
  const detect = vi.fn(async () => ({ version: '1.10.0', publishedAt }))
  const updates = createUpdates('1.9.0', detect, notify)
  await Promise.all([updates.check(), updates.check()])
  expect(detect).toHaveBeenCalledTimes(1)
  expect(notify.mock.calls.map(([state]) => state.status)).toEqual(['checking', 'available'])
  expect(updates.read()).toEqual({
    installedVersion: '1.9.0',
    status: 'available',
    version: '1.10.0',
    publishedAt,
  })
})

it.each(['1.9.0', '1.8.9', null])(
  'ignore une version identique, antérieure ou absente (%s)',
  async (version) => {
    const updates = createUpdates(
      '1.9.0',
      async () => (version ? { version, publishedAt } : null),
      vi.fn(),
    )
    await updates.check()
    expect(updates.read().status).toBe('current')
  },
)

it.each(['timeout', 'offline', 'invalid'])(
  'permet de réessayer après une erreur %s',
  async (message) => {
    const detect = vi.fn(async () => null).mockRejectedValueOnce(new Error(message))
    const updates = createUpdates('1.9.0', detect, vi.fn())
    await updates.check()
    expect(updates.read().status).toBe('error')
    await updates.check()
    expect(updates.read().status).toBe('current')
  },
)

it('ne lance aucune vérification hors distribution', async () => {
  const notify = vi.fn()
  const updates = createUpdates('1.9.0', undefined, notify)
  await updates.check()
  expect(updates.read()).toEqual({ installedVersion: '1.9.0', status: 'disabled' })
  expect(notify).not.toHaveBeenCalled()
})

it('lance une seule installation après détection et autorise un nouvel essai après échec', async () => {
  const install = vi.fn(async () => {}).mockRejectedValueOnce(new Error('Sparkle 8'))
  const updates = createUpdates(
    '1.9.0',
    async () => ({ version: '1.10.0', publishedAt }),
    vi.fn(),
    install,
  )
  await updates.install()
  expect(install).not.toHaveBeenCalled()
  await updates.check()
  const first = updates.install()
  expect(updates.read().status).toBe('installing')
  await Promise.all([first, updates.install(), updates.check()])
  expect(install).toHaveBeenCalledOnce()
  expect(updates.read().status).toBe('failed')
  await updates.install()
  expect(install).toHaveBeenCalledTimes(2)
})
