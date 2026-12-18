import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'

test('ouvre Vectoriser au premier lancement', () => {
  render(<App />)

  const menu = within(screen.getByRole('navigation', { name: 'Outils' }))
  expect(menu.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Vectoriser',
    'Gommer',
    'Convertir Audio',
    'Imprimer',
  ])
  expect(menu.getByRole('button', { current: 'page' }).textContent).toBe('Vectoriser')
  const workspace = within(screen.getByRole('main'))
  expect(workspace.getByRole('heading', { level: 1 }).textContent).toBe('Vectoriser')
  expect(workspace.getByText('Transformez vos images en tracés vectoriels')).toBeTruthy()
})
