import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

function expectSelected(name: string) {
  expect(screen.getByRole('button', { current: 'page' }).textContent).toBe(name)
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe(name)
}

test('ouvre Vectoriser au premier lancement et laisse Imprimer désactivé', async () => {
  const user = userEvent.setup()
  render(<App />)
  const menu = within(screen.getByRole('navigation', { name: 'Outils' }))
  expect(menu.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Vectoriser',
    'Retoucher',
    'Convertir Audio',
    'Imprimer À venir',
  ])
  expectSelected('Vectoriser')
  expect(screen.getByText('Transformez vos images en tracés vectoriels')).toBeTruthy()
  const print = menu.getByRole('button', { name: 'Imprimer À venir' })
  expect(print.matches(':disabled')).toBe(true)
  await user.click(print)
  expectSelected('Vectoriser')
})

test('change d’outil au clavier et saute Imprimer', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.tab()
  await user.tab()
  await user.keyboard('{Enter}')
  expectSelected('Retoucher')
  expect(screen.getByText(/dessin.*gomme/)).toBeTruthy()
  await user.tab()
  await user.keyboard(' ')
  expectSelected('Convertir Audio')
  expect(screen.getByText(/Téléchargez.*lien YouTube/)).toBeTruthy()
  await user.tab()
  expect(document.activeElement).toBe(screen.getByRole('button', { expanded: true }))
})

test.each(['Retoucher', 'Convertir Audio'])('retrouve %s à la relance', async (name) => {
  const user = userEvent.setup()
  const app = render(<App />)
  await user.click(screen.getByRole('button', { name }))
  app.unmount()
  render(<App />)
  expectSelected(name)
  await user.click(screen.getByRole('button', { name: 'Vectoriser' }))
  expectSelected('Vectoriser')
})

test('rouvre Retoucher avec la préférence historique erase', () => {
  localStorage.setItem('lastTool', 'erase')
  render(<App />)
  expectSelected('Retoucher')
  expect(screen.getByRole('button', { name: 'Rechercher dans Finder' })).toBeTruthy()
})

test.each(['print', 'inconnu'])('revient à Vectoriser pour la préférence %s', (id) => {
  localStorage.setItem('lastTool', id)
  render(<App />)
  expectSelected('Vectoriser')
})

test('permet de naviguer même sans accès au stockage', async () => {
  const user = userEvent.setup()
  function denyAccess(): never {
    throw new DOMException('Accès refusé', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denyAccess)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denyAccess)
  render(<App />)
  expectSelected('Vectoriser')
  await user.click(screen.getByRole('button', { name: 'Retoucher' }))
  expectSelected('Retoucher')
})

test('conserve l’outil quand on masque puis réaffiche la barre latérale', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Retoucher' }))
  await user.click(screen.getByRole('button', { name: /Masquer/, expanded: true }))
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Retoucher' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: /Afficher/, expanded: false }))
  expectSelected('Retoucher')
})
