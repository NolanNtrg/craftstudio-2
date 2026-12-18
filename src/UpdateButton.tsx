import { useEffect, useState } from 'react'
import type { UpdateState } from '../electron/update-api'
import { version } from '../package.json'
import './UpdateButton.css'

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
    <div className="update-footer">
      <span>v{state.installedVersion}</span>
      <button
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
        {available && <span className="update-dot" aria-hidden="true" />}
      </button>
      {(hovered || focused) && (
        <span role="tooltip">
          {label}
          {status === 'failed' && <strong>{messages.failed}</strong>}
          {action && <strong>{action}</strong>}
        </span>
      )}
    </div>
  )
}
