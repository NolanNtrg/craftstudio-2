import { useRef, useState, type PointerEvent } from 'react'
import type { ImagePreviewProps } from './ImageImport'
import ImageViewport from './ImageViewport'
import './RetouchPreview.css'

type Point = { x: number; y: number }
type Tool = 'pen' | 'eraser'

function imagePoint({ currentTarget, clientX, clientY }: PointerEvent<HTMLCanvasElement>) {
  const bounds = currentTarget.getBoundingClientRect()
  return {
    x: ((clientX - bounds.left) * currentTarget.width) / bounds.width,
    y: ((clientY - bounds.top) * currentTarget.height) / bounds.height,
  }
}

export default function RetouchPreview({ source, url, onReplace, dockPath }: ImagePreviewProps) {
  const image = useRef<HTMLImageElement>(null)
  const drawing = useRef<HTMLCanvasElement>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const [moving, setMoving] = useState(false)
  const [tool, setTool] = useState<Tool | null>('pen')
  const [diameters, setDiameters] = useState({ pen: 4, eraser: 24 })
  const pointer = useRef<Point | null>(null)
  const cursor = useRef<HTMLSpanElement>(null)
  const diameter = tool ? diameters[tool] : 0
  const stroke = useRef<{ pointerId: number; last: Point } | null>(null)

  async function save() {
    if (!image.current || !drawing.current || saving) return
    setSaving(true)
    setSaveError(false)
    try {
      const copy = new OffscreenCanvas(drawing.current.width, drawing.current.height)
      const context = copy.getContext('2d')
      if (!context || !window.craftStudio) throw new Error('Enregistrement indisponible.')
      context.drawImage(image.current, 0, 0)
      context.drawImage(drawing.current, 0, 0)
      const png = await copy.convertToBlob({ type: 'image/png' })
      await window.craftStudio.savePng(source, new Uint8Array(await png.arrayBuffer()), dockPath)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (!tool || event.button !== 0 || stroke.current) return
    const context = event.currentTarget.getContext('2d')
    if (!context) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = imagePoint(event)
    stroke.current = { pointerId: event.pointerId, last: point }
    context.fillStyle = context.strokeStyle = tool === 'eraser' ? '#fff' : '#000'
    context.lineWidth = diameter
    context.lineCap = 'round'
    context.beginPath()
    context.arc(point.x, point.y, diameter / 2, 0, 2 * Math.PI)
    context.fill()
  }

  function positionCursor() {
    if (!cursor.current || !drawing.current || !pointer.current) return
    const bounds = drawing.current.getBoundingClientRect()
    cursor.current.style.left = pointer.current.x - bounds.left + 'px'
    cursor.current.style.top = pointer.current.y - bounds.top + 'px'
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    pointer.current = { x: event.clientX, y: event.clientY }
    positionCursor()
    draw(event)
  }

  function draw(event: PointerEvent<HTMLCanvasElement>) {
    const current = stroke.current
    if (!current || current.pointerId !== event.pointerId) return
    const context = event.currentTarget.getContext('2d')
    if (!context) return
    const point = imagePoint(event)
    context.beginPath()
    context.moveTo(current.last.x, current.last.y)
    context.lineTo(point.x, point.y)
    context.stroke()
    current.last = point
  }

  function stop(event: PointerEvent<HTMLCanvasElement>) {
    if (stroke.current?.pointerId === event.pointerId) stroke.current = null
  }

  return (
    <>
      <figure>
        <ImageViewport moving={moving} setMoving={setMoving} size={size} onScroll={positionCursor}>
          <img
            ref={image}
            src={url}
            alt={source.name}
            draggable={false}
            onLoad={({ currentTarget }) =>
              setSize({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })
            }
          />
          {size && (
            <canvas
              ref={drawing}
              width={size.width}
              height={size.height}
              aria-label="Zone de dessin"
              data-active={!!tool && !moving}
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={(event) => {
                draw(event)
                stop(event)
              }}
              onPointerCancel={stop}
              onLostPointerCapture={stop}
            />
          )}
          {size && tool && !moving && (
            <span
              ref={cursor}
              aria-hidden="true"
              className="brush-outline"
              style={{ width: (diameter / size.width) * 100 + '%' }}
            />
          )}
        </ImageViewport>
        <figcaption title={source.name} aria-live="polite">
          {source.name}
        </figcaption>
      </figure>
      <div className="preview-actions">
        <button type="button" onClick={onReplace}>
          Remplacer l’image
        </button>
        <button
          type="button"
          className="retouch-tool"
          aria-pressed={!moving && tool === 'pen'}
          onClick={() => {
            setMoving(false)
            setTool(!moving && tool === 'pen' ? null : 'pen')
          }}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M14 4l6 6-10 10H4v-6L14 4zm1.5-1.5 1-1a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-1 1-6-6zM3 21h7v2H1z" />
          </svg>
          Feutre
        </button>
        <button
          type="button"
          className="retouch-tool"
          aria-pressed={!moving && tool === 'eraser'}
          onClick={() => {
            setMoving(false)
            setTool(!moving && tool === 'eraser' ? null : 'eraser')
          }}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          >
            <path d="M8 20h5l9-10-8-7L2 15zM7 10l8 7M12 20h10" />
          </svg>
          Gomme
        </button>
        {tool && (
          <label className="brush-size">
            Diamètre
            <input
              type="range"
              aria-label={tool === 'pen' ? 'Diamètre du feutre' : 'Diamètre de la gomme'}
              min="1"
              max="200"
              value={diameter}
              aria-valuetext={diameter === 1 ? '1 pixel' : diameter + ' pixels'}
              onChange={(event) =>
                setDiameters({ ...diameters, [tool]: event.currentTarget.valueAsNumber })
              }
            />
            <span>{diameter} px</span>
          </label>
        )}
        <button type="button" className="save-copy" disabled={!size || saving} onClick={save}>
          Enregistrer une copie PNG
        </button>
      </div>
      {saveError && (
        <p role="alert">
          Impossible d’enregistrer la copie PNG. Choisissez un autre nom ou dossier et réessayez.
        </p>
      )}
    </>
  )
}
