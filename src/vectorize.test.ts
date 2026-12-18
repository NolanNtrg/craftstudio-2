import { Canvas, createCanvas, loadImage } from '@napi-rs/canvas'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { vectorize } from './vectorize'

beforeEach(() => {
  vi.stubGlobal('OffscreenCanvas', Canvas)
  vi.stubGlobal('createImageBitmap', async (source: Blob) => {
    const image = await loadImage(new Uint8Array(await source.arrayBuffer()))
    return Object.assign(image, { close: vi.fn() })
  })
})
afterEach(() => vi.unstubAllGlobals())

async function renderEnlarged(svg: string) {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
  expect(root.getAttribute('viewBox')).toBe('0 0 120 80')
  expect(root.querySelector('path')).toBeTruthy()
  expect(root.querySelector('image, [href]')).toBeNull()
  const image = await loadImage(Uint8Array.from(new TextEncoder().encode(svg)))
  image.width = 1200
  image.height = 800
  const context = createCanvas(1200, 800).getContext('2d')
  context.drawImage(image, 0, 0)
  return (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data)
}

test('conserve les aplats, le trou et le fond transparent du PNG à ×10', async () => {
  const canvas = createCanvas(120, 80)
  const context = canvas.getContext('2d')
  context.fillStyle = 'red'
  context.arc(35, 40, 30, 0, 2 * Math.PI)
  context.arc(35, 40, 15, 0, 2 * Math.PI)
  context.fill('evenodd')
  context.fillStyle = 'blue'
  context.fillRect(80, 30, 20, 20)
  const pixel = await renderEnlarged(
    await vectorize(new Blob([new Uint8Array(canvas.toBuffer('image/png'))])),
  )
  expect(pixel(350, 180)).toEqual([255, 0, 0, 255])
  expect(pixel(900, 400)).toEqual([0, 0, 255, 255])
  expect(pixel(350, 400)[3]).toBe(0)
  expect(pixel(30, 30)[3]).toBe(0)
})

test('restitue le contour asymétrique de la silhouette JPEG à ×10', async () => {
  const canvas = createCanvas(120, 80)
  const context = canvas.getContext('2d')
  context.fillStyle = 'white'
  context.fillRect(0, 0, 120, 80)
  context.fillStyle = 'black'
  context.fillRect(20, 10, 20, 60)
  context.fillRect(40, 50, 60, 20)
  const pixel = await renderEnlarged(
    await vectorize(new Blob([new Uint8Array(canvas.toBuffer('image/jpeg'))])),
  )
  for (const [x, y] of [
    [220, 120],
    [380, 480],
    [980, 680],
    [420, 520],
  ]) {
    expect(pixel(x, y)[0]).toBeLessThan(40)
  }
  for (const [x, y] of [
    [180, 120],
    [420, 480],
    [1020, 680],
    [980, 720],
  ]) {
    expect(pixel(x, y)[0]).toBeGreaterThan(215)
  }
})

test('signale un fichier illisible ou un PNG sans tracé visible', async () => {
  const empty = createCanvas(120, 80).toBuffer('image/png')
  for (const source of [new Blob(['corrompu']), new Blob([new Uint8Array(empty)])]) {
    await expect(vectorize(source)).rejects.toThrow('Impossible de vectoriser cette image.')
  }
})

test.each(['image/png', 'image/jpeg'] as const)(
  'lisse le dessin %s sans halo ni perte des traits fins',
  async (type) => {
    const canvas = createCanvas(120, 80)
    const c = canvas.getContext('2d')
    c.fillStyle = 'white'
    c.fillRect(0, 0, 120, 80)
    c.strokeStyle = 'black'
    c.lineWidth = 4
    c.arc(25, 25, 18, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = 'black'
    for (let i = 0; i < 50; i++) c.fillRect(52 + i, 8 + Math.floor(i * 0.68), 1, 5)
    c.fillRect(10, 55, 5, 20)
    c.fillRect(10, 70, 25, 5)
    c.fillRect(50, 58, 50, 1)
    c.fillRect(50, 60, 50, 1)
    const source = new Blob([
      new Uint8Array(
        type === 'image/png' ? canvas.toBuffer('image/png') : canvas.toBuffer('image/jpeg', 85),
      ),
    ])
    const counts = []
    for (const value of [0, 50, 100]) {
      const svg = await vectorize(source, value)
      if (value === 0) expect(svg).not.toContain('Q')
      expect(svg).not.toMatch(/rgb\((?!0,0,0\))/)
      counts.push(svg.match(/[LQ]/g)?.length ?? 0)
      const pixel = await renderEnlarged(svg)
      expect(pixel(250, 250)[0]).toBe(255)
      expect(pixel(250, 70)[0]).toBe(0)
      if (value === 50) {
        for (const [x, y] of [
          [750, 585],
          [750, 605],
          [105, 745],
          [145, 705],
          [725, 235],
        ])
          expect(pixel(x, y)[0]).toBe(0)
        expect(pixel(750, 595)[0]).toBe(255)
        expect(pixel(155, 695)[0]).toBe(255)
      }
    }

    expect(counts[0]).toBeGreaterThan(counts[1])
    expect(counts[1]).toBeGreaterThan(counts[2])
  },
)
