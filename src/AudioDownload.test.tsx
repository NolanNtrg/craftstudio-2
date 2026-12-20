import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'
import type { Progress, Video } from '../electron/youtube'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

afterEach(() => {
  delete window.audioTools
  localStorage.clear()
})
const video = { id: 'aB12_-34567', title: 'Ma vidéo', duration: 65 }
async function setup() {
  const user = userEvent.setup()
  let notify: (p: Progress) => void
  const api = (window.audioTools = {
    verify: vi.fn().mockResolvedValue(video),
    download: vi.fn(),
    cancel: vi.fn(),
    reveal: vi.fn(),
    subscribe: (listener: (p: Progress) => void) => {
      notify = listener
      return () => {}
    },
  })
  render(<App />)
  const click = (name: string) => user.click(screen.getByRole('button', { name }))
  await click('Convertir Audio')
  const input = screen.getByLabelText('Lien YouTube')
  await user.click(input)
  await user.paste('https://youtu.be/' + video.id)
  expect(api.verify).not.toHaveBeenCalled()
  return { api, user, input, click, progress: (value: Progress) => act(() => notify(value)) }
}
test('ignore une vérification dépassée', async () => {
  const { api, user, input } = await setup()
  const first = deferred<Video>()
  api.verify.mockReturnValueOnce(first.promise)
  await user.keyboard('{Enter}')
  await user.clear(input)
  await user.paste('https://youtu.be/abcdefghijk')
  await user.keyboard('{Enter}')
  await act(async () => first.resolve({ ...video, title: 'Ancienne vidéo' }))
  expect(screen.getByText('Ma vidéo')).toBeTruthy()
  expect(screen.queryByText('Ancienne vidéo')).toBeNull()
})
test('conserve le transfert, annule et permet une nouvelle tentative', async () => {
  const { api, user, click, progress } = await setup()
  const job = deferred<string>()
  api.download
    .mockReturnValueOnce(job.promise)
    .mockResolvedValueOnce('dismissed')
    .mockResolvedValueOnce('saved')
  await user.keyboard('{Enter}')
  expect(screen.getByText('1:05')).toBeTruthy()
  const save = 'Télécharger en MP3…'
  await click(save)
  progress({ stage: 'Téléchargement', percent: 42 })
  await click('Retoucher')
  await click('Convertir Audio')
  expect(screen.getByText(/42 %/)).toBeTruthy()
  expect(api.download).toHaveBeenCalledTimes(1)
  progress({ stage: 'Conversion' })
  await click('Annuler')
  expect(api.cancel).toHaveBeenCalledOnce()
  await act(async () => job.resolve('cancelled'))
  progress({ stage: 'Enregistrement' })
  expect(screen.getByText('Téléchargement annulé')).toBeTruthy()
  await click(save)
  await click(save)
  await click('Afficher dans le Finder')
  expect(api.reveal).toHaveBeenCalledOnce()
})
