import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'

const levels = [1, 1.5, 2, 3, 4, 6, 8, 12, 16]

type Props = {
  size?: { width: number; height: number }
  children: ReactNode
  onScroll: () => void
  moving: boolean
  setMoving: (active: boolean) => void
}

export default function ImageViewport({ size, children, onScroll, moving, setMoving }: Props) {
  const view = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const anchor = useRef<{ x: number; y: number; u: number; v: number } | null>(null)
  const previous = levels.findLast((step) => step < zoom)
  const next = levels.find((step) => step > zoom)

  function rememberAnchor(event?: WheelEvent) {
    const frame = view.current!
    const bounds = frame.getBoundingClientRect()
    const image = surface.current!.getBoundingClientRect()
    if (!image.width || !image.height) return
    const x = event ? event.clientX - bounds.left : frame.clientWidth / 2
    const y = event ? event.clientY - bounds.top : frame.clientHeight / 2
    anchor.current = {
      x,
      y,
      u: Math.max(0, Math.min(1, (bounds.left + x - image.left) / image.width)),
      v: Math.max(0, Math.min(1, (bounds.top + y - image.top) / image.height)),
    }
  }

  function changeZoom(value: number) {
    rememberAnchor()
    setZoom(value)
  }

  useEffect(() => {
    const frame = view.current!
    // Chromium also sets ctrlKey on pinch gestures, without a Control keydown.
    let controlDown = false
    let lastWheelTime = -Infinity
    let lastDirection = 0

    function trackControl(event: KeyboardEvent) {
      if (event.key !== 'Control' || event.repeat) return
      controlDown = event.ctrlKey
      lastWheelTime = -Infinity
    }

    function resetControl() {
      controlDown = false
    }

    function wheel(event: WheelEvent) {
      if (!event.ctrlKey || !size) return
      event.preventDefault()
      if (!event.deltaY || drag.current || event.buttons) return
      rememberAnchor(event)
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? frame.clientHeight
            : 1
      const delta = event.deltaY * unit
      let step = 0.012 * Math.asinh(delta / 2)
      if (controlDown) {
        // Allow one small step immediately, then bound the speed of a burst.
        const direction = Math.sign(delta)
        const elapsed = direction === lastDirection ? event.timeStamp - lastWheelTime : Infinity
        const limit = Math.min(0.025, Math.max(0, elapsed) * 0.0004)
        step = direction * Math.min(Math.abs(delta) * 0.00025, limit)
        lastWheelTime = event.timeStamp
        lastDirection = direction
      }
      const factor = Math.exp(-step)
      setZoom((current) =>
        Math.min(levels[levels.length - 1], Math.max(1, Math.round(current * factor * 1e6) / 1e6)),
      )
    }
    frame.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', trackControl)
    window.addEventListener('keyup', trackControl)
    window.addEventListener('blur', resetControl)
    return () => {
      frame.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', trackControl)
      window.removeEventListener('keyup', trackControl)
      window.removeEventListener('blur', resetControl)
    }
  }, [size])

  const syncCursor = useEffectEvent(onScroll)
  useLayoutEffect(() => {
    const frame = view.current!
    const image = surface.current!.getBoundingClientRect()
    const point = anchor.current
    if (zoom === 1) {
      frame.scrollLeft = frame.scrollTop = 0
      setMoving(false)
    } else if (point) {
      frame.scrollLeft = image.width * point.u - point.x
      frame.scrollTop = image.height * point.v - point.y
    }
    syncCursor()
  }, [zoom, setMoving])

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!moving) return
    event.stopPropagation()
    if (drag.current || event.button !== 0) return
    const frame = event.currentTarget
    frame.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      x: frame.scrollLeft + event.clientX,
      y: frame.scrollTop + event.clientY,
    }
  }

  function stopDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null
  }

  return (
    <>
      <div
        className="mb-3 flex items-center justify-center gap-2"
        role="group"
        aria-label="Zoom et déplacement"
      >
        <button
          className="image-button image-tool px-3 py-1.5 text-[14px] disabled:opacity-55"
          type="button"
          aria-label="Zoom arrière"
          disabled={!previous}
          onClick={() => previous && changeZoom(previous)}
        >
          −
        </button>
        <span
          className="min-w-[7ch] text-[14px] tabular-nums"
          title="Ctrl + molette ou pincement sur le trackpad"
          aria-live="polite"
        >
          {Math.round(zoom * 100)} %
        </span>
        <button
          className="image-button image-tool px-3 py-1.5 text-[14px] disabled:opacity-55"
          type="button"
          aria-label="Zoom avant"
          disabled={!size || !next}
          onClick={() => next && changeZoom(next)}
        >
          +
        </button>
        <button
          className="image-button image-tool px-3 py-1.5 text-[14px] disabled:opacity-55"
          type="button"
          disabled={!previous}
          onClick={() => changeZoom(1)}
        >
          Ajuster
        </button>
        <button
          className="image-button image-tool px-3 py-1.5 text-[14px] disabled:opacity-55"
          type="button"

          disabled={!previous}
          aria-pressed={moving}
          onClick={() => setMoving(!moving)}
        >
          Déplacer
        </button>
      </div>
      <div
        ref={view}
        role="group"
        aria-label="Vue de l’image"
        tabIndex={0}
        className="relative flex h-[max(220px,100vh-470px)] items-start overflow-auto overscroll-contain [container-type:size] [overflow-anchor:none] data-[moving=true]:cursor-grab data-[moving=true]:touch-none data-[moving=true]:active:cursor-grabbing"
        data-moving={moving}
        onScroll={onScroll}
        onPointerDownCapture={startDrag}
        onPointerMove={(event) => {
          const start = drag.current
          if (!start || start.id !== event.pointerId) return
          event.currentTarget.scrollLeft = start.x - event.clientX
          event.currentTarget.scrollTop = start.y - event.clientY
        }}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
      >
        <div
          ref={surface}
          className="relative m-auto flex-none overflow-hidden select-none"
          style={
            size && {
              width: `calc(min(${size.width}px, 100cqw, ${(100 * size.width) / size.height}cqh) * ${zoom})`,
            }
          }
        >
          {children}
        </div>
      </div>
    </>
  )
}
