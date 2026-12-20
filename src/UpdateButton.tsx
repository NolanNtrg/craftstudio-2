import { useEffect, useState } from 'react'
import type { UpdateState } from '../electron/update-api'
import { version } from '../package.json'

const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' })
const messages = {
  disabled: 'Mises à jour indisponibles dans cette version',
  checking: 'Vérification en cours…',
  current: 'CraftStudio est à jour',
  error: 'Vérification impossible · Réessayer',
  installing: 'Mise à jour en cours…',
  failed: 'Installation impossible · Réessayer',
}

export default function UpdateButton() {
  const [state, setState] = useState<UpdateState>({ status: 'disabled', installedVersion: version })
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  useEffect(() => window.updates?.subscribe(setState), [])
  const { status } = state
  const busy = status === 'checking' || status === 'installing'
  const available = status === 'available' || status === 'failed'
  const label = available
    ? `Version ${state.version} disponible · publiée le ${date.format(new Date(state.publishedAt))}`
    : messages[status]
  const action = available
    ? 'Mettre à jour et redémarrer'
    : status === 'current'
      ? 'Rechercher une mise à jour'
      : ''
  function activate() {
    if (busy || status === 'disabled') return
    if (available) void window.updates?.install()
    else void window.updates?.check()
  }

  return (
    <div className="relative mt-auto flex items-center justify-center gap-[5px] py-4 text-[12px] text-[#68686e] tabular-nums">
      <span>v{state.installedVersion}</span>
      <button
        className="group relative grid size-7 place-items-center rounded-[7px] hover:bg-hover hover:text-ink focus-visible:bg-hover focus-visible:text-ink"
        type="button"
        aria-label={[label, status === 'failed' ? messages.failed : '', action]
          .filter(Boolean)
          .join(' · ')}
        aria-disabled={busy || status === 'disabled'}
        aria-busy={busy}
        tabIndex={window.updates ? 0 : -1}
        onClick={activate}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setHovered(false)
            setFocused(false)
          }
        }}
      >
        <svg
          className="motion-safe:group-aria-busy:animate-spin"
          aria-hidden="true"
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 10a8 8 0 0 0-13.7-3.7L4 9m0-5v5h5M4 14a8 8 0 0 0 13.7 3.7L20 15m0 5v-5h-5" />
        </svg>
        {available && (
          <span
            className="update-dot absolute top-0.5 right-0.5 size-[7px] rounded-full border-[1.5px] border-solid border-sidebar bg-[#e83238]"
            aria-hidden="true"
          />
        )}
      </button>
      {(hovered || focused) && (
        <span
          className="absolute bottom-[calc(100%-8px)] box-border w-max max-w-full rounded-lg bg-[#303033] px-2.5 py-2 text-center leading-[1.45] text-white shadow-[0_3px_12px_rgb(0_0_0/14%)]"
          role="tooltip"
        >
          {label}
          {status === 'failed' && (
            <strong className="mt-1 block font-semibold">{messages.failed}</strong>
          )}
          {action && <strong className="mt-1 block font-semibold">{action}</strong>}
        </span>
      )}
    </div>
  )
}
