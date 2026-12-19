import { defaultSmoothing } from './smoothing'
import {
  ImageTracer,
  LayeringMode,
  RgbColor,
  FillStyle,
  InterpolationMode,
} from '@image-tracer-ts/core'

// A sampling grid can miss an entire shape. Count coarse RGBA buckets instead,
// then let the tracer refine their representative colors by clustering.
function palette({ data }: ImageData, limit: number) {
  const buckets = new Map<number, { color: RgbColor; count: number }>()
  let transparent = false
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) {
      transparent = true
      continue
    }
    const key =
      ((data[i] >> 4) << 12) |
      ((data[i + 1] >> 4) << 8) |
      ((data[i + 2] >> 4) << 4) |
      (data[i + 3] >> 4)
    const bucket = buckets.get(key)
    if (bucket) bucket.count++
    else buckets.set(key, { color: RgbColor.fromPixelArray(data, i / 4), count: 1 })
  }
  const colors = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, transparent ? limit - 1 : limit)
    .map((bucket) => bucket.color)
  if (transparent) colors.push(new RgbColor(0, 0, 0, 0))
  return colors
}

async function decode(source: Blob) {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  try {
    const { width, height } = bitmap
    const context = new OffscreenCanvas(width, height).getContext('2d')
    if (!context) throw new Error('Canvas 2D indisponible.')
    context.drawImage(bitmap, 0, 0)
    return context.getImageData(0, 0, width, height)
  } finally {
    bitmap.close()
  }
}

// Reserve thresholding for opaque, high-contrast drawings on white paper.
// Keep the original palette for color, transparent images and grayscale photos.
function isInkDrawing({ data, width, height }: ImageData) {
  let paper = 0
  let ink = 0
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    if (data[i + 3] !== 255 || Math.max(r, g, b) - Math.min(r, g, b) > 24) return false
    if (g >= 225) paper++
    if (g <= 64) ink++
  }
  const total = width * height
  return ink > 0 && paper >= total * 0.5 && paper + ink >= total * 0.85
}

function isolateInk({ data }: ImageData) {
  // Trace only the black shapes. A single white backing avoids seams between
  // adjacent outlines and keeps the original paper visible through holes.
  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] = data[i] + data[i + 1] + data[i + 2] < 3 * 128 ? 255 : 0
    data[i] = data[i + 1] = data[i + 2] = 0
  }
}

export async function vectorize(source: Blob, smoothing = defaultSmoothing): Promise<string> {
  try {
    const pixels = await decode(source)
    const drawing = isInkDrawing(pixels)
    if (drawing) isolateInk(pixels)
    // The tracer compares squared distances in source pixels.
    const tolerance = (smoothing / 60) ** 2
    const tracer = new ImageTracer({
      numberOfColors: 16,
      viewBox: true,
      layeringMode: LayeringMode.SEQUENTIAL,
      interpolation: smoothing === 0 ? InterpolationMode.OFF : InterpolationMode.INTERPOLATE,
      // Keep straight-line fits below half a pixel so arcs stay curved at high settings.
      lineErrorMargin: Math.min(tolerance, 0.24),
      // A negative margin rejects even exact quadratic fits through pixel corners.
      curveErrorMargin: smoothing === 0 ? -1 : tolerance,
      fillStyle: drawing || !smoothing ? FillStyle.FILL : FillStyle.STROKE_FILL,
      minShapeOutline: drawing ? 4 : 8,
    })
    const svg = tracer.setColorQuantizeFunction(palette).traceImageToSvg(pixels)
    if (!svg.includes('<path ') || /NaN|Infinity/.test(svg)) {
      throw new Error('Aucun tracé valide.')
    }
    return drawing ? svg.replace('>', '><rect width="100%" height="100%" fill="white"/>') : svg
  } catch (cause) {
    throw new Error('Impossible de vectoriser cette image.', { cause })
  }
}
