import { useEffect, useRef, useState } from 'react'
import { videoId, type AudioBridge, type Video, type Progress } from '../electron/youtube'

declare global {
  interface Window {
    audioTools?: AudioBridge
  }
}

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return [
    ...(minutes >= 60 ? [Math.floor(minutes / 60)] : []),
    minutes % 60,
    Math.floor(seconds % 60),
  ]
    .map((v, i) => String(v).padStart(i ? 2 : 1, '0'))
    .join(':')
}
function message(error: unknown) {
  return error instanceof Error
    ? error.message.replace(/^.*?Error: /, '')
    : 'Une erreur est survenue. Réessayez.'
}

export default function AudioDownload() {
  const [url, setUrl] = useState('')
  const [video, setVideo] = useState<Video>()
  const [checking, setChecking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<Progress>()
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const request = useRef(0)
  const api = window.audioTools
  useEffect(() => api?.subscribe(setProgress), [api])

  function reset() {
    request.current++
    setVideo(undefined)
    setChecking(false)
    setError('')
    setResult('')
  }
  async function verify() {
    reset()
    const token = request.current
    if (!videoId(url)) return setError('Collez le lien HTTPS d’une vidéo YouTube ou d’un Short.')
    if (!api) return setError('Ouvrez CraftStudio sur Mac pour vérifier ce lien.')
    setChecking(true)
    try {
      const info = await api.verify(url.trim())
      if (token === request.current) setVideo(info)
    } catch (e) {
      if (token === request.current) setError(message(e))
    } finally {
      if (token === request.current) setChecking(false)
    }
  }
  async function download() {
    if (!api || !video || busy) return
    setBusy(true)
    setError('')
    setResult('')
    setProgress(undefined)
    try {
      setResult(await api.download(video.id))
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="mt-8 max-w-[760px] text-[14px]">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy && !checking) void verify()
        }}
      >
        <label className="mb-2 block font-semibold" htmlFor="youtube">
          Lien YouTube
        </label>
        <div className="flex items-center justify-between gap-3.5">
          <input
            className="min-w-0 flex-1 rounded-lg border border-solid border-field-border px-3 py-2.5 [font:inherit] focus:outline-2 focus:outline-action"
            id="youtube"
            disabled={busy}
            value={url}
            placeholder="https://www.youtube.com/watch?v=…"
            onChange={(e) => {
              reset()
              setUrl(e.target.value)
            }}
          />
          <button className="audio-button" disabled={busy || checking}>
            {checking ? 'Vérification…' : 'Vérifier'}
          </button>
        </div>
      </form>
      {video && (
        <article className="mt-6 rounded-[14px] border border-solid border-surface-border bg-surface p-[22px] [&>div+div]:mt-5 [&>div+div]:pt-4 [&>div+div]:border-t [&>div+div]:border-divider [&>div+div]:[border-top-style:solid]">
          <div className="flex items-center justify-between gap-3.5">
            <strong className="text-[17px] wrap-anywhere">{video.title}</strong>
            <span className="text-metadata tabular-nums">{duration(video.duration)}</span>
          </div>
          {busy ? (
            <div role="status">
              {progress ? (
                <>
                  <div className="flex items-center justify-between gap-3.5">
                    <span className="text-metadata tabular-nums">
                      {progress.stage} {progress.percent !== undefined && progress.percent + ' %'}
                    </span>
                    {progress.stage !== 'Enregistrement' && (
                      <button
                        className="audio-button bg-action-neutral text-inherit"
                        onClick={() => api?.cancel()}
                      >
                        Annuler
                      </button>
                    )}
                  </div>
                  <progress
                    className="mt-3 w-full accent-action"
                    aria-label={progress.stage}
                    value={progress.percent}
                    max={100}
                  />
                </>
              ) : (
                'Choisissez le dossier de destination…'
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3.5">
              {result === 'saved' ? (
                <>
                  <span className="text-metadata tabular-nums">MP3 enregistré</span>
                  <button className="audio-button" onClick={() => api?.reveal()}>
                    Afficher dans le Finder
                  </button>
                </>
              ) : (
                <>
                  <span className="text-metadata tabular-nums">
                    {result === 'cancelled' ? 'Téléchargement annulé' : 'Audio MP3'}
                  </span>
                  <button className="audio-button" onClick={download}>
                    Télécharger en MP3…
                  </button>
                </>
              )}
            </div>
          )}
        </article>
      )}
      {error && (
        <p className="m-0 mt-4 text-[15px] text-audio-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
