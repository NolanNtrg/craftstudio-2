import { useEffect, useState } from 'react'
import type { ImagePreviewProps } from './ImageImport'
import { defaultSmoothing, type TraceRequest } from './smoothing'
import VectorWorker from './vectorize.worker?worker&inline'

export default function VectorPreview({ source, url, onReplace }: ImagePreviewProps) {
  const [request, setRequest] = useState<{ smoothing: number; delay: number }>()
  const [result, setResult] = useState<{ url: string; svg: Blob }>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [original, setOriginal] = useState(false)
  const [status, setStatus] = useState<'idle' | 'running' | 'failed'>('idle')
  const smoothing = request?.smoothing ?? defaultSmoothing
  const running = status === 'running'
  const showingResult = result && !original

  async function save() {
    if (!result || status !== 'idle' || saving) return
    setSaving(true)
    setSaveError(false)
    try {
      if (!window.craftStudio) throw new Error('Enregistrement indisponible.')
      await window.craftStudio.saveSvg(source, await result.svg.text())
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  function trace(value: number, delay = 0) {
    setSaveError(false)
    setStatus('running')
    setRequest({ smoothing: value, delay })
    setOriginal(false)
  }

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url)
    },
    [result],
  )

  useEffect(() => {
    if (!request) return
    let active = true
    let worker: Worker | undefined
    let pendingUrl: string | undefined

    function fail() {
      worker?.terminate()
      if (active) setStatus('failed')
    }

    function start({ smoothing }: { smoothing: number }) {
      try {
        worker = new VectorWorker()
        worker.onerror = fail
        worker.onmessageerror = fail
        worker.onmessage = async ({ data }: MessageEvent<Blob | null>) => {
          if (!active) return
          worker?.terminate()
          if (!data) return fail()
          try {
            pendingUrl = URL.createObjectURL(data)
            const image = new Image()
            image.src = pendingUrl
            await image.decode()
            if (!active) return
            setResult({ url: pendingUrl, svg: data })
            pendingUrl = undefined
            setStatus('idle')
          } catch {
            fail()
          }
        }
        worker.postMessage({ source, smoothing } satisfies TraceRequest)
      } catch {
        fail()
      }
    }

    const timer = request.delay ? window.setTimeout(() => start(request), request.delay) : undefined
    if (!request.delay) start(request)
    return () => {
      active = false
      window.clearTimeout(timer)
      worker?.terminate()
      if (pendingUrl) URL.revokeObjectURL(pendingUrl)
    }
  }, [source, request])

  return (
    <>
      <figure className="m-0 w-full">
        <img
          className="h-[max(240px,100vh-430px)] w-full object-contain"
          src={showingResult ? result.url : url}
          alt={showingResult ? 'Résultat vectorisé de ' + source.name : source.name}
          draggable={false}
        />
        <figcaption className="mt-3 truncate" title={source.name} aria-live="polite">
          {running && result ? 'Vectorisation en cours…' : source.name}
        </figcaption>
      </figure>
      {result && (
        <div className="flex w-full max-w-[520px] items-center gap-2.5 text-[13px]">
          <label className="mr-1.5 font-semibold text-ink" htmlFor="smoothing">
            Lissage
          </label>
          <span>Pixellisé</span>
          <input
            className="flex-1 accent-action"
            id="smoothing"
            type="range"
            min="0"
            max="100"
            value={smoothing}
            onChange={(event) => trace(event.currentTarget.valueAsNumber, 200)}
          />
          <span>Lisse</span>
          <button
            type="button"
            className="image-button px-2.5 py-1.5 text-[13px] disabled:bg-transparent disabled:text-muted"
            disabled={smoothing === defaultSmoothing}
            onClick={() => trace(defaultSmoothing)}
          >
            Réinitialiser
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button className="image-button" type="button" onClick={onReplace}>
          Remplacer l’image
        </button>
        {result && (
          <div
            className="flex items-center gap-0.5 rounded-[11px] bg-panel p-[3px]"
            role="group"
            aria-label="Comparer les images"
          >
            <button
              className="rounded-lg px-4 py-[9px] text-[15px] font-semibold text-ink aria-pressed:bg-white aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/14%)]"
              type="button"
              aria-pressed={original}
              onClick={() => setOriginal(true)}
            >
              Original
            </button>
            <button
              className="rounded-lg px-4 py-[9px] text-[15px] font-semibold text-ink aria-pressed:bg-white aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/14%)]"
              type="button"
              aria-pressed={!original}
              onClick={() => setOriginal(false)}
            >
              Résultat
            </button>
          </div>
        )}
        {result && status !== 'failed' && (
          <button
            type="button"
            className="image-primary"
            disabled={running || saving}
            onClick={save}
          >
            Enregistrer en SVG…
          </button>
        )}
        {(!result || status === 'failed') && (
          <button
            type="button"
            className="image-primary"
            disabled={running}
            onClick={() => trace(smoothing)}
          >
            <span aria-live="polite">
              {running
                ? 'Vectorisation en cours…'
                : status === 'failed'
                  ? 'Réessayer'
                  : 'Vectoriser'}
            </span>
          </button>
        )}
      </div>
      {saveError && (
        <p className="m-0 text-[15px] text-[#ae2727]" role="alert">
          Impossible d’enregistrer le SVG. Vérifiez le dossier choisi et réessayez.
        </p>
      )}
      {status === 'failed' && (
        <p className="m-0 text-[15px] text-[#ae2727]" role="alert">
          Impossible de vectoriser cette image. Réessayez.
        </p>
      )}
    </>
  )
}
