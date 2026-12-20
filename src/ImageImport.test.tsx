import App from './App'
import type { DockImage } from '../electron/dock-api'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import ImageImport from './ImageImport'

const decode = vi.fn()
const revoke = vi.fn()

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: (file: Blob) => (file instanceof File ? 'blob:' + file.name : 'blob:svg'),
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

test.each(['vectorize', 'retouch'] as const)(
  '%s : ouvre le sélecteur au clavier, conserve le choix après annulation et accepte un remplacement au clic',
  async (mode) => {
    const user = userEvent.setup()
    const { container } = render(<ImageImport mode={mode} />)
    const input = container.querySelector('input')!
    const opened = vi.fn()
    input.addEventListener('click', opened)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(opened).toHaveBeenCalledOnce()
    await user.upload(input, photo())
    await screen.findByRole('img', { name: 'photo.jpg' })
    if (mode === 'retouch') {
      expect(screen.queryByRole('button', { name: 'Vectoriser' })).toBeNull()
      const image = screen.getByRole('img')
      Object.defineProperties(image, {
        naturalWidth: { value: 800 },
        naturalHeight: { value: 600 },
      })
      fireEvent.load(image)
      await user.click(screen.getByRole('button', { name: 'Zoom avant' }))
      expect(screen.getByText('150 %')).toBeTruthy()
    }
    opened.mockClear()
    await user.click(screen.getByRole('button', { name: 'Remplacer l’image' }))
    expect(opened).toHaveBeenCalledOnce()
    fireEvent(input, new Event('cancel'))
    expect(screen.getByText('photo.jpg')).toBeTruthy()
    await user.upload(input, photo('autre.jpeg'))
    await screen.findByText('autre.jpeg')
    if (mode === 'retouch') expect(screen.getByText('100 %')).toBeTruthy()
    expect(revoke).toHaveBeenCalledWith('blob:photo.jpg')
  },
)

test.each(['vectorize', 'retouch'] as const)(
  '%s : signale le survol, refuse les dépôts invalides en conservant l’aperçu et permet de réessayer',
  async (mode) => {
    render(<ImageImport mode={mode} />)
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
  },
)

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

const workers: {
  postMessage: ReturnType<typeof vi.fn>
  terminate: ReturnType<typeof vi.fn>
  onmessage: (event: MessageEvent) => void
}[] = []
vi.mock('./vectorize.worker?worker&inline', () => ({
  default: class {
    postMessage = vi.fn()
    terminate = vi.fn()
    onmessage!: (event: MessageEvent) => void
    constructor() {
      workers.push(this)
    }
  },
}))

beforeEach(() => {
  workers.length = 0
})

function respond(
  index: number,
  data: Blob | null = new Blob(['<svg/>'], { type: 'image/svg+xml' }),
) {
  return act(async () => {
    workers[index].onmessage(new MessageEvent('message', { data }))
  })
}

test('vectorise une fois au clavier et compare sans recalcul après annulation ou dépôt refusé', async () => {
  const user = userEvent.setup()
  const { container } = render(<ImageImport />)
  const source = photo()
  drop(source)
  const start = await screen.findByRole('button', { name: 'Vectoriser' })
  expect(workers).toHaveLength(0)
  start.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByText('Vectorisation en cours…')).toBeTruthy()
  expect(start.matches(':disabled')).toBe(true)
  await user.click(start)
  expect(workers[0].postMessage).toHaveBeenCalledWith({ source, smoothing: 50 })
  await respond(0)
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:svg')
  fireEvent(container.querySelector('input')!, new Event('cancel'))
  drop(photo(), photo())
  expect(screen.getByRole('button', { name: 'Résultat', pressed: true })).toBeTruthy()
  await user.click(screen.getByText('Original'))
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:photo.jpg')
  await user.click(screen.getByText('Résultat'))
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:svg')
  expect(workers).toHaveLength(1)
  expect(workers[0].postMessage).toHaveBeenCalledOnce()
  drop(photo('nouvelle.jpg'))
  await screen.findByText('nouvelle.jpg')
  expect(screen.queryByText('Résultat')).toBeNull()
  await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:svg'))
})

test('permet de réessayer après un échec du calcul ou du décodage SVG', async () => {
  const user = userEvent.setup()
  render(<ImageImport />)
  drop(photo())
  await user.click(await screen.findByText('Vectoriser'))
  await respond(0, null)
  expect(screen.getByRole('alert').textContent).toMatch(/Impossible de vectoriser/)
  await user.click(screen.getByText('Réessayer'))
  decode.mockRejectedValueOnce(new Error())
  await respond(1)
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:photo.jpg')
  await user.click(screen.getByText('Réessayer'))
  await respond(2)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:svg')
})

test('interrompt le calcul au remplacement et ignore le résultat tardif', async () => {
  const user = userEvent.setup()
  render(<ImageImport />)
  drop(photo())
  await user.click(await screen.findByText('Vectoriser'))
  drop(photo(), photo())
  expect(workers[0].terminate).not.toHaveBeenCalled()
  drop(photo('nouvelle.jpg'))
  await screen.findByText('nouvelle.jpg')
  expect(workers[0].terminate).toHaveBeenCalled()
  await respond(0)
  expect(screen.getByRole('img').getAttribute('src')).toBe('blob:nouvelle.jpg')
  expect(screen.getByText('Vectoriser')).toBeTruthy()
})

test('regroupe les réglages, ignore le calcul dépassé et réinitialise le lissage', async () => {
  render(<ImageImport />)
  const source = photo()
  drop(source)
  fireEvent.click(await screen.findByText('Vectoriser'))
  await respond(0)
  const slider = screen.getByRole('slider', { name: 'Lissage' }) as HTMLInputElement
  expect(slider.value).toBe('50')
  vi.useFakeTimers()
  try {
    const adjust = (value: string) => fireEvent.change(slider, { target: { value } })
    adjust('10')
    adjust('20')
    adjust('85')
    expect(screen.getByText('Vectorisation en cours…')).toBeTruthy()
    expect(workers).toHaveLength(1)
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(workers).toHaveLength(2)
    expect(workers[1].postMessage).toHaveBeenCalledWith({ source, smoothing: 85 })
    adjust('100')
    expect(workers[1].terminate).toHaveBeenCalled()
    await respond(1)
    expect(screen.getByText('Vectorisation en cours…')).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(200)
    })
    await respond(2)
    expect(screen.queryByText('Vectorisation en cours…')).toBeNull()
    fireEvent.click(screen.getByText('Réinitialiser'))
    expect(slider.value).toBe('50')
    expect(workers[3].postMessage).toHaveBeenCalledWith({ source, smoothing: 50 })
    await respond(3)
    adjust('0')
    act(() => {
      vi.advanceTimersByTime(200)
    })
  } finally {
    vi.useRealTimers()
  }
  drop(photo('nouveau.jpg'))
  await screen.findByText('nouveau.jpg')
  expect(workers[4].terminate).toHaveBeenCalled()
  await respond(4)
  expect(screen.queryByRole('slider')).toBeNull()
  fireEvent.click(screen.getByText('Vectoriser'))
  await respond(5)
  expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('50')
})

test('enregistre au clavier depuis Original et permet un nouvel essai sans recalcul', async () => {
  const user = userEvent.setup()
  const saveSvg = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  vi.stubGlobal('craftStudio', { saveSvg })
  render(<ImageImport />)
  const source = photo('motif.été.JPG')
  drop(source)
  await user.click(await screen.findByText('Vectoriser'))
  expect(screen.queryByText('Enregistrer en SVG…')).toBeNull()
  await respond(0, new Blob(['<svg>aperçu</svg>']))
  await user.click(screen.getByText('Original'))
  const save = screen.getByRole('button', { name: 'Enregistrer en SVG…' })
  save.focus()
  await user.keyboard('{Enter}')
  expect((await screen.findByRole('alert')).textContent).toMatch(/Impossible d’enregistrer/)
  expect(saveSvg).toHaveBeenCalledWith(source, '<svg>aperçu</svg>')
  await user.click(save)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(workers).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Original', pressed: true })).toBeTruthy()
})

test('seul le dernier lissage validé peut être enregistré', async () => {
  const saveSvg = vi.fn()
  vi.stubGlobal('craftStudio', { saveSvg })
  const source = photo()
  render(<ImageImport />)
  drop(source)
  fireEvent.click(await screen.findByText('Vectoriser'))
  await respond(0)
  fireEvent.change(screen.getByRole('slider'), { target: { value: '90' } })
  const save = screen.getByText('Enregistrer en SVG…')
  expect(save.matches(':disabled')).toBe(true)
  fireEvent.click(save)
  expect(saveSvg).not.toHaveBeenCalled()
  await vi.waitFor(() => expect(workers).toHaveLength(2))
  await respond(1, null)
  expect(screen.queryByText('Enregistrer en SVG…')).toBeNull()
  fireEvent.click(screen.getByText('Réessayer'))
  await respond(2, new Blob(['<svg>90</svg>']))
  fireEvent.click(screen.getByText('Enregistrer en SVG…'))
  await vi.waitFor(() => expect(saveSvg).toHaveBeenCalledWith(source, '<svg>90</svg>'))
})

test.each(['vectorize', 'audio', 'erase'])(
  'ouvre le dépôt du Dock dans l’outil compatible depuis %s',
  async (id) => {
    localStorage.setItem('lastTool', id)
    let send: (image: DockImage) => void
    vi.stubGlobal('craftStudio', {
      onDockImage(listener: typeof send) {
        send = listener
        return () => {}
      },
    })
    try {
      render(<App />)
      act(() =>
        send({ path: '/dock.jpg', name: 'dock.jpg', bytes: new Uint8Array([255, 216, 255]) }),
      )
      await screen.findByRole('img', { name: 'dock.jpg' })
      expect(decode).toHaveBeenCalledOnce()
      expect(screen.getByRole('button', { current: 'page' }).textContent).toBe(
        id === 'erase' ? 'Retoucher' : 'Vectoriser',
      )
      expect(localStorage.getItem('lastTool')).toBe(id === 'erase' ? 'erase' : 'vectorize')
      act(() => send('multiple'))
      expect(screen.getByRole('alert').textContent).toMatch(/une seule image/)
      act(() => send('unreadable'))
      expect(screen.getByRole('alert').textContent).toMatch(/Impossible de lire/)
      act(() => send({ path: '/faux.png', name: 'faux.png', bytes: new Uint8Array([0]) }))
      await screen.findByText(/Format incompatible/)
      expect(screen.getByRole('img', { name: 'dock.jpg' })).toBeTruthy()
    } finally {
      localStorage.clear()
    }
  },
)
