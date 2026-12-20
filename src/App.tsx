import AudioDownload from './AudioDownload'
import { useState } from 'react'
import UpdateButton from './UpdateButton'
import ImageImport from './ImageImport'
import scissors from '../assets/icon.svg'

const tools = [
  {
    id: 'vectorize',
    importsImages: true,
    name: 'Vectoriser',
    description: 'Transformez vos images en tracés vectoriels',
    path: 'M3 3h6v6H3z M15 15h6v6h-6z M9 6h3a6 6 0 0 1 6 6v3 M6 9v9h9',
  },
  {
    id: 'erase',
    importsImages: true,
    name: 'Retoucher',
    description: 'Retouchez vos images avec les outils de dessin et la gomme.',
    path: 'M8 20 3 15a2 2 0 0 1 0-3l9-9a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8H8Zm-1-12 10 10M13 20h9',
  },
  {
    id: 'audio',
    name: 'Convertir Audio',
    description: 'Téléchargez la piste audio d’une vidéo depuis un lien YouTube.',
    path: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
  },
  {
    id: 'print',
    disabled: true,
    name: 'Imprimer',
    path: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
  },
]

const preferenceKey = 'lastTool'

function readLastTool() {
  try {
    const id = localStorage.getItem(preferenceKey)
    return tools.find((tool) => tool.id === id && !tool.disabled) ?? tools[0]
  } catch {
    return tools[0]
  }
}

function App() {
  const [selected, setSelected] = useState(readLastTool)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const toggleLabel = sidebarOpen ? 'Masquer la barre latérale' : 'Afficher la barre latérale'

  function selectTool(tool: (typeof tools)[number]) {
    setSelected(tool)
    try {
      localStorage.setItem(preferenceKey, tool.id)
    } catch {
      // La navigation reste disponible si le stockage local est inaccessible.
    }
  }

  return (
    <div className="grid h-screen grid-rows-[50px_1fr] grid-cols-[215px_minmax(0,1fr)] has-[aside[hidden]]:grid-cols-1">
      <aside
        className="row-span-full [&:not([hidden])]:flex flex-col border-r border-sidebar-divider [border-right-style:solid] bg-sidebar px-3 select-none"
        id="sidebar"
        hidden={!sidebarOpen}
      >
        <div className="flex flex-col items-center justify-center gap-2 pt-[54px] pb-8 text-[19px] font-semibold [app-region:drag]">
          <img src={scissors} width="48" height="48" alt="" />
          CraftStudio
        </div>
        <nav className="grid gap-1" aria-label="Outils">
          {tools.map((tool) => (
            <button
              className="group flex items-center gap-3 rounded-[9px] px-3.5 py-[11px] text-[14px] font-medium aria-[current=page]:bg-selection aria-[current=page]:font-semibold enabled:hover:bg-hover disabled:text-secondary"
              key={tool.id}
              onClick={() => selectTool(tool)}
              aria-current={tool === selected ? 'page' : undefined}
              disabled={tool.disabled}
              aria-label={tool.disabled ? `${tool.name} À venir` : undefined}
            >
              <svg
                className="text-secondary group-aria-[current=page]:text-accent"
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={tool.path} />
              </svg>
              {tool.name}
              {tool.disabled && <span className="ml-auto text-[12px]"> À venir</span>}
            </button>
          ))}
        </nav>
        {sidebarOpen && <UpdateButton />}
      </aside>
      <header className="relative flex items-center justify-center bg-banner text-[14px] font-semibold text-on-banner select-none [app-region:drag]">
        <button
          className="absolute left-[86px] grid rounded-md p-1.5 hover:bg-banner-hover focus-visible:outline-on-banner aria-expanded:left-3 [app-region:no-drag]"
          aria-controls="sidebar"
          aria-expanded={sidebarOpen}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => setSidebarOpen((open) => !open)}
        >
          <svg
            aria-hidden="true"
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <rect x="2" y="4" width="20" height="16" rx="3" />
            <path d="M9 4v16" />
          </svg>
        </button>
        CraftStudio
      </header>
      <main className="overflow-auto px-9 py-8">
        <h1 className="m-0 text-[28px]">{selected.name}</h1>
        <p className="m-0 mt-1.5 text-[15px] text-secondary">{selected.description}</p>
        <div hidden={selected.id !== 'audio'}>
          <AudioDownload />
        </div>
        <div hidden={selected.id !== 'vectorize'}>
          <ImageImport
            onDockOpen={
              !selected.importsImages || selected.id === 'vectorize'
                ? () => selectTool(tools[0])
                : undefined
            }
          />
        </div>
        <div hidden={selected.id !== 'erase'}>
          <ImageImport
            mode="retouch"
            onDockOpen={selected.id === 'erase' ? () => selectTool(selected) : undefined}
          />
        </div>
      </main>
    </div>
  )
}

export default App
