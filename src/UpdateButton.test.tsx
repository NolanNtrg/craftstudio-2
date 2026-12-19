import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { UpdateAPI, UpdateState } from '../electron/update-api'
import UpdateButton from './UpdateButton'

const available = {
  status: 'available',
  installedVersion: '1.9.0',
  version: '1.10.0',
  publishedAt: '2026-12-12T12:00:00Z',
} as const

function setup(initial: UpdateState) {
  let publish: (state: UpdateState) => void
  const unsubscribe = vi.fn()
  const api: UpdateAPI = {
    subscribe(listener) {
      publish = listener
      listener(initial)
      return unsubscribe
    },
    check: vi.fn(async () => {}),
    install: vi.fn(async () => {}),
  }
  vi.stubGlobal('updates', api)
  const { unmount } = render(<UpdateButton />)
  return {
    user: userEvent.setup(),
    api,
    unsubscribe,
    unmount,
    button: screen.getByRole('button'),
    send: (state: UpdateState) => act(() => publish(state)),
  }
}

afterEach(() => vi.unstubAllGlobals())

test('affiche la version installée, la date de publication au survol et le point rouge', async () => {
  const { user, button, api, send, unmount, unsubscribe } = setup({
    status: 'checking',
    installedVersion: '1.9.0',
  })
  expect(button.querySelector('.update-dot')).toBeNull()
  send(available)
  expect(screen.getByText('v1.9.0')).toBeTruthy()
  expect(button.querySelector('.update-dot')).toBeTruthy()
  expect(screen.queryByRole('tooltip')).toBeNull()
  await user.hover(button)
  expect(screen.getByRole('tooltip').textContent).toContain(
    'Version 1.10.0 disponible · publiée le 12 décembre 2026',
  )
  await user.unhover(button)
  expect(screen.queryByRole('tooltip')).toBeNull()
  await user.click(button)
  expect(api.install).toHaveBeenCalledTimes(1)
  send({ ...available, status: 'installing' })
  await user.click(button)
  expect(api.install).toHaveBeenCalledTimes(1)
  unmount()
  expect(unsubscribe).toHaveBeenCalledOnce()
})

test('propose la mise à jour au clavier et ferme l’infobulle avec Échap', async () => {
  const { user, api, button } = setup(available)
  await user.tab()
  expect(document.activeElement).toBe(button)
  expect(screen.getByRole('tooltip').textContent).toContain('Mettre à jour et redémarrer')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('tooltip')).toBeNull()
  await user.keyboard('{Enter}')
  expect(api.install).toHaveBeenCalledOnce()
  expect(api.check).not.toHaveBeenCalled()
})

test.each([
  ['current', 'CraftStudio est à jour', 1],
  ['error', 'Vérification impossible · Réessayer', 1],
  ['checking', 'Vérification en cours…', 0],
  ['disabled', 'Mises à jour indisponibles', 0],
] as const)('état %s et nouvelle vérification', async (status, label, calls) => {
  const { user, button, api } = setup({ status, installedVersion: '1.9.0' })
  expect(button.getAttribute('aria-label')).toContain(label)
  expect(button.querySelector('.update-dot')).toBeNull()
  await user.tab()
  await user.keyboard(' ')
  expect(api.check).toHaveBeenCalledTimes(calls)
  expect(api.install).not.toHaveBeenCalled()
})
