import { createCanvas } from '@napi-rs/canvas'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import RetouchPreview from './RetouchPreview'

function setup() {
  render(<RetouchPreview source={new File([], 'photo.png')} url="blob:photo" onReplace={vi.fn()} />)
  const image = screen.getByRole('img')
  Object.defineProperties(image, {
    naturalWidth: { value: 400 },
    naturalHeight: { value: 200 },
  })
  fireEvent.load(image)
  const canvas = screen.getByLabelText<HTMLCanvasElement>('Zone de dessin')
  const context = createCanvas(canvas.width, canvas.height).getContext('2d')
  Object.assign(canvas, { getContext: () => context, setPointerCapture: vi.fn() })
  const bounds = vi.spyOn(canvas, 'getBoundingClientRect')
  bounds.mockReturnValue(new DOMRect(10, 20, 200, 100))
  return {
    canvas,
    bounds,
    pixel: (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data),
  }
}

const black = [0, 0, 0, 255]

test('un clic dépose un point noir opaque et les changements de sélection conservent le dessin', () => {
  const { canvas, pixel } = setup()
  const pen = screen.getByRole('button', { name: 'Feutre', pressed: true })
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 60, clientY: 40 })
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 60, clientY: 40 })
  expect(pixel(100, 40)).toEqual(black)
  expect(pixel(110, 40)[3]).toBe(0)
  fireEvent.click(pen)
  expect(pen.getAttribute('aria-pressed')).toBe('false')
  fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 90, clientY: 40 })
  fireEvent.click(pen)
  expect(pixel(160, 40)[3]).toBe(0)
  expect(pixel(100, 40)).toEqual(black)
})

test('relie les points éloignés et termine le geste hors cadre même après redimensionnement', () => {
  const { canvas, pixel, bounds } = setup()
  fireEvent.pointerDown(canvas, { pointerId: 7, clientX: 20, clientY: 70 })
  expect(canvas.setPointerCapture).toHaveBeenCalledWith(7)
  fireEvent.pointerMove(canvas, { pointerId: 7, clientX: 200, clientY: 70 })
  for (let x = 20; x < 380; x++) expect(pixel(x, 100)).toEqual(black)
  bounds.mockReturnValue(new DOMRect(0, 0, 400, 200))
  fireEvent.pointerUp(canvas, { pointerId: 7, clientX: 420, clientY: 100 })
  expect(pixel(399, 100)).toEqual(black)
  fireEvent.pointerMove(canvas, { pointerId: 7, clientX: 200, clientY: 160 })
  expect(pixel(200, 160)[3]).toBe(0)
  fireEvent.pointerDown(canvas, { pointerId: 7, clientX: 100, clientY: 160 })
  expect(pixel(100, 160)).toEqual(black)
  fireEvent.pointerCancel(canvas, { pointerId: 7 })
  fireEvent.pointerMove(canvas, { pointerId: 7, clientX: 150, clientY: 160 })
  expect(pixel(150, 160)[3]).toBe(0)
})

const white = [255, 255, 255, 255]

test('la gomme recouvre le feutre et la transparence en blanc puis accepte un nouveau trait', () => {
  const { canvas, pixel } = setup()
  function dot(clientX: number) {
    const event = { pointerId: 1, clientX, clientY: 70 }
    fireEvent.pointerDown(canvas, event)
    fireEvent.pointerUp(canvas, event)
  }
  dot(60)
  expect(pixel(100, 100)).toEqual(black)
  fireEvent.click(screen.getByRole('button', { name: 'Gomme' }))
  expect(screen.getByRole('button', { name: 'Gomme', pressed: true })).toBeTruthy()
  const diameter = screen.getByRole('slider', { name: 'Diamètre de la gomme' })
  fireEvent.change(diameter, { target: { value: '10' } })
  dot(60)
  expect(pixel(100, 100)).toEqual(white)
  expect(pixel(103, 100)).toEqual(white)
  expect(pixel(106, 100)[3]).toBe(0)
  fireEvent.change(diameter, { target: { value: '40' } })
  dot(110)
  expect(pixel(106, 100)[3]).toBe(0)
  expect(pixel(218, 100)).toEqual(white)
  expect(pixel(221, 100)[3]).toBe(0)
  fireEvent.click(screen.getByRole('button', { name: 'Feutre' }))
  dot(60)
  expect(pixel(100, 100)).toEqual(black)
  expect(pixel(103, 100)).toEqual(white)
})

test('le survol ne peint rien et le passage rapide de la gomme reste continu jusqu’au bord', () => {
  const { canvas, pixel } = setup()
  fireEvent.click(screen.getByRole('button', { name: 'Gomme' }))
  fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 110, clientY: 70 })
  expect(pixel(200, 100)[3]).toBe(0)
  fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 10, clientY: 70 })
  fireEvent.pointerUp(canvas, { pointerId: 2, clientX: 230, clientY: 70 })
  for (let x = 0; x < 400; x++) expect(pixel(x, 100)).toEqual(white)
  fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 110, clientY: 40 })
  expect(pixel(200, 40)[3]).toBe(0)
})

test('garde le dessin après un échec et permet de réessayer la copie PNG', async () => {
  const { canvas, pixel } = setup()
  const savePng = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  vi.stubGlobal('craftStudio', { savePng })
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return { drawImage: vi.fn() }
      }
      async convertToBlob() {
        return new Blob(['png'])
      }
    },
  )
  try {
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 60, clientY: 40 })
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 60, clientY: 40 })
    const button = screen.getByRole('button', { name: 'Enregistrer une copie PNG' })
    fireEvent.click(button)
    expect((await screen.findByRole('alert')).textContent).toMatch(/Impossible d’enregistrer/)
    fireEvent.click(button)
    await vi.waitFor(() => expect(savePng).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(pixel(100, 40)).toEqual(black)
  } finally {
    vi.unstubAllGlobals()
  }
})

test('adapte le point et le trait du feutre sur une image réduite sans modifier les autres diamètres', () => {
  const { canvas, pixel } = setup()
  const penSize = () => screen.getByRole<HTMLInputElement>('slider', { name: 'Diamètre du feutre' })
  const eraserSize = () =>
    screen.getByRole<HTMLInputElement>('slider', { name: 'Diamètre de la gomme' })
  expect(penSize().value).toBe('4')
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 60, clientY: 40 })
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 60, clientY: 40 })
  fireEvent.change(penSize(), { target: { value: '32' } })
  expect(screen.getByText('32 px')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Gomme' }))
  expect(eraserSize().value).toBe('24')
  fireEvent.change(eraserSize(), { target: { value: '60' } })
  fireEvent.click(screen.getByRole('button', { name: 'Feutre' }))
  expect(penSize().value).toBe('32')
  fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 60, clientY: 80 })
  expect(pixel(114, 120)).toEqual(black)
  expect(pixel(117, 120)[3]).toBe(0)
  fireEvent.pointerUp(canvas, { pointerId: 2, clientX: 160, clientY: 80 })
  expect(pixel(200, 135)).toEqual(black)
  expect(pixel(200, 137)[3]).toBe(0)
  expect(pixel(100, 40)).toEqual(black)
  expect(pixel(104, 40)[3]).toBe(0)
  fireEvent.click(screen.getByRole('button', { name: 'Gomme' }))
  expect(eraserSize().value).toBe('60')
})

test('zoome, déplace la vue sans dessiner et corrige le bord avant de revenir à la vue entière', () => {
  const { canvas, bounds, pixel } = setup()
  const view = screen.getByLabelText('Vue de l’image')
  Object.assign(view, { setPointerCapture: vi.fn() })
  const zoom = screen.getByRole('button', { name: 'Zoom avant' })
  fireEvent.click(zoom)
  expect(screen.getByText('150 %')).toBeTruthy()
  fireEvent.click(zoom)
  expect(screen.getByText('200 %')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Déplacer' }))
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 110, clientY: 70 })
  fireEvent.pointerMove(view, { pointerId: 1, clientX: 10, clientY: 20 })
  fireEvent.pointerUp(view, { pointerId: 1, clientX: 10, clientY: 20 })
  expect(view.scrollLeft).toBe(100)
  expect(view.scrollTop).toBe(50)
  expect(pixel(200, 100)[3]).toBe(0)
  fireEvent.click(screen.getByRole('button', { name: 'Déplacer' }))
  bounds.mockReturnValue(new DOMRect(-200, -100, 400, 200))
  const point = { pointerId: 2, clientX: 197, clientY: 97 }
  fireEvent.pointerDown(canvas, point)
  fireEvent.pointerUp(canvas, point)
  expect(pixel(397, 197)).toEqual(black)
  fireEvent.click(screen.getByRole('button', { name: 'Zoom arrière' }))
  bounds.mockReturnValue(new DOMRect(-100, -50, 300, 150))
  fireEvent.click(screen.getByRole('button', { name: 'Gomme' }))
  fireEvent.pointerDown(canvas, point)
  fireEvent.pointerUp(canvas, point)
  expect(pixel(397, 197)).toEqual(white)
  fireEvent.click(screen.getByRole('button', { name: 'Ajuster' }))
  expect(screen.getByText('100 %')).toBeTruthy()
  expect(view.scrollLeft).toBe(0)
  expect(view.scrollTop).toBe(0)
  expect(pixel(397, 197)).toEqual(white)
})

test('Ctrl + molette ajuste finement le zoom et laisse le défilement ordinaire intact', () => {
  const { canvas } = setup()
  expect(fireEvent.wheel(canvas, { deltaY: -100 })).toBe(true)
  expect(screen.getByText('100 %')).toBeTruthy()
  function wheel(deltaY: number, deltaMode = 0) {
    expect(fireEvent.wheel(canvas, { ctrlKey: true, deltaY, deltaMode })).toBe(false)
  }
  wheel(-100)
  const percent = () => parseInt(screen.getByText(/\d+ %/).textContent!)
  expect(percent()).toBeGreaterThan(100)
  expect(percent()).toBeLessThan(110)
  wheel(100)
  expect(percent()).toBe(100)
  wheel(-3, 1)
  expect(percent()).toBeGreaterThan(100)
  fireEvent.click(screen.getByRole('button', { name: 'Zoom avant' }))
  expect(percent()).toBe(150)
  wheel(-2)
  expect(percent()).toBeGreaterThan(150)
  fireEvent.click(screen.getByRole('button', { name: 'Zoom arrière' }))
  expect(percent()).toBe(150)
  fireEvent.click(screen.getByRole('button', { name: 'Ajuster' }))
  wheel(100)
  expect(percent()).toBe(100)
})

test('limite les rafales de Ctrl + molette sans ralentir le pincement après relâchement', () => {
  const { canvas } = setup()
  fireEvent.keyDown(window, { key: 'Control', ctrlKey: true })
  for (let i = 0; i < 20; i++) {
    fireEvent.wheel(canvas, { ctrlKey: true, deltaY: -100 })
  }
  const percent = () => parseInt(screen.getByText(/\d+ %/).textContent!)
  expect(percent()).toBeGreaterThan(100)
  expect(percent()).toBeLessThan(112)
  fireEvent.wheel(canvas, { ctrlKey: true, deltaY: 100 })
  expect(percent()).toBeLessThan(110)
  fireEvent.keyUp(window, { key: 'Control' })
  fireEvent.click(screen.getByRole('button', { name: 'Ajuster' }))
  fireEvent.wheel(canvas, { ctrlKey: true, deltaY: -100 })
  expect(percent()).toBe(106)
})
