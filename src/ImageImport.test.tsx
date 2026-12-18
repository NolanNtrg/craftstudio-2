import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import ImageImport from './ImageImport'

const decode = vi.fn()
const revoke = vi.fn()

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: (file: File) => 'blob:' + file.name,
    revokeObjectURL: revoke,
  })
  vi.stubGlobal(
    'Image',
    class {
      decode = decode
    },
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

function photo(name = 'photo.jpg') {
  return new File([new Uint8Array([255, 216, 255])], name, { type: 'image/jpeg' })
}

function drop(...files: File[]) {
  fireEvent.drop(screen.getByRole('region'), { dataTransfer: { files } })
}

test('ouvre le sélecteur au clavier, conserve le choix après annulation et accepte un remplacement au clic', async () => {
  const user = userEvent.setup()
  const { container } = render(<ImageImport />)
  const input = container.querySelector('input')!
  const opened = vi.fn()
  input.addEventListener('click', opened)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(opened).toHaveBeenCalledOnce()
  await user.upload(input, photo())
  await screen.findByRole('img', { name: 'photo.jpg' })
  opened.mockClear()
  await user.click(screen.getByRole('button', { name: 'Remplacer l’image' }))
  expect(opened).toHaveBeenCalledOnce()
  fireEvent(input, new Event('cancel'))
  expect(screen.getByText('photo.jpg')).toBeTruthy()
  await user.upload(input, photo('autre.jpeg'))
  await screen.findByText('autre.jpeg')
  expect(revoke).toHaveBeenCalledWith('blob:photo.jpg')
})

test('signale le survol, refuse les dépôts invalides en conservant l’aperçu et permet de réessayer', async () => {
  render(<ImageImport />)
  const zone = screen.getByRole('region')
  fireEvent.dragOver(zone, { dataTransfer: {} })
  expect(zone.dataset.dragging).toBe('true')
  drop(new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'dessin.png'))
  await screen.findByText('dessin.png')
  expect(zone.dataset.dragging).toBe('false')
  drop(photo(), photo())
  expect(screen.getByRole('alert').textContent).toMatch(/une seule image/)
  drop(new File(['GIF89a'], 'faux.jpg', { type: 'image/jpeg' }))
  await screen.findByText(/Format incompatible/)
  decode.mockRejectedValueOnce(new Error())
  drop(photo())
  await screen.findByText(/Impossible de lire/)
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:dessin.png')
  expect(revoke).toHaveBeenCalledWith('blob:photo.jpg')
  drop(photo())
  await screen.findByText('photo.jpg')
  expect(screen.queryByRole('alert')).toBeNull()
})

test('ignore une image dont le décodage se termine après le dernier dépôt', async () => {
  render(<ImageImport />)
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  decode.mockReturnValueOnce(pending)
  drop(photo('ancienne.jpg'))
  await vi.waitFor(() => expect(decode).toHaveBeenCalledOnce())
  drop(photo())
  await screen.findByText('photo.jpg')
  finish()
  await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:ancienne.jpg'))
  expect(screen.getByText('photo.jpg')).toBeTruthy()
})
