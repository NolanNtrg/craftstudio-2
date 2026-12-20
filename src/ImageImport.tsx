import type { DockImage } from '../electron/dock-api'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import RetouchPreview from './RetouchPreview'
import VectorPreview from './VectorPreview'

const readError = 'Impossible de lire cette image. Essayez un autre fichier.'

async function isSupported(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const png = [137, 80, 78, 71, 13, 10, 26, 10]
  const jpeg = [255, 216, 255]
  return [png, jpeg].some((signature) => signature.every((byte, i) => bytes[i] === byte))
}

export type ImagePreviewProps = {
  source: File
  dockPath?: string
  url: string
  onReplace: () => void
}

export default function ImageImport({
  mode = 'vectorize',
  onDockOpen,
}: {
  mode?: 'vectorize' | 'retouch'
  onDockOpen?: () => void
}) {
  const Preview = mode === 'retouch' ? RetouchPreview : VectorPreview
  const picker = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  const [preview, setPreview] = useState<{ file: File; url: string; dockPath?: string }>()
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  useEffect(
    () => () => {
      request.current++
    },
    [],
  )
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url)
    },
    [preview],
  )

  const openFromDock = useEffectEvent((image: DockImage) => {
    onDockOpen?.()
    if (typeof image === 'string') void importFiles(image)
    else void importFiles([new File([image.bytes], image.name)], image.path)
  })

  const receivesDockImages = !!onDockOpen
  useEffect(() => {
    if (receivesDockImages) return window.craftStudio?.onDockImage?.(openFromDock)
  }, [receivesDockImages])

  async function importFiles(
    files: FileList | File[] | 'multiple' | 'unreadable',
    dockPath?: string,
  ) {
    const id = ++request.current
    setError('')
    if (files === 'unreadable') {
      setError(readError)
      return
    }
    if (files === 'multiple' || files.length !== 1) {
      setError('Déposez une seule image locale à la fois.')
      return
    }

    let url: string | undefined
    try {
      const file = files[0]
      if (!(await isSupported(file))) {
        if (id === request.current)
          setError('Format incompatible. Choisissez une image JPG, JPEG ou PNG.')
        return
      }
      if (id !== request.current) return
      url = URL.createObjectURL(file)
      const image = new Image()
      image.src = url
      await image.decode()
      if (id === request.current) {
        setPreview({ file, url, dockPath })
        url = undefined
      }
    } catch {
      if (id === request.current) setError(readError)
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }

  return (
    <section
      aria-label="Importer une image"
      className="mt-7 flex min-h-[max(410px,100vh-260px)] flex-col items-center justify-center gap-6 rounded-[20px] border-2 border-dashed border-panel bg-[#f6f6f8] p-6 text-center text-muted data-[dragging=true]:border-mint data-[dragging=true]:bg-selection has-[#smoothing]:gap-4"
      data-dragging={dragging}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        void importFiles(event.dataTransfer.files)
      }}
    >
      {preview ? (
        <Preview
          key={preview.url}
          source={preview.file}
          dockPath={preview.dockPath}
          url={preview.url}
          onReplace={() => picker.current?.click()}
        />
      ) : (
        <div>
          <svg
            aria-hidden="true"
            width="56"
            height="56"
            viewBox="0 0 48 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <rect x="11" y="6" width="33" height="29" rx="5" />
            <circle cx="21" cy="15" r="3" />
            <path d="M12 30l8-7 5 4 9-10 10 10M4 14v23a5 5 0 0 0 5 5h27" />
          </svg>
          <h2 className="m-0 mt-3.5 text-[20px] font-semibold text-ink">Glissez votre image ici</h2>
          <p className="m-0 mt-1.5 text-[15px]">JPG, JPEG et PNG</p>
        </div>
      )}
      <input
        hidden
        ref={picker}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={(event) => {
          const input = event.currentTarget
          if (input.files?.length) void importFiles(input.files)
          input.value = ''
        }}
      />
      {!preview && (
        <button className="image-button" type="button" onClick={() => picker.current?.click()}>
          <svg
            aria-hidden="true"
            className="text-mint"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          >
            <path d="M3 19V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z M3 11h18" />
          </svg>
          Rechercher dans Finder
        </button>
      )}
      {error && (
        <p className="m-0 text-[15px] text-[#ae2727]" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
