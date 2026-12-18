import scissors from '../assets/icon.svg'
import './App.css'

const tools = [
  { name: 'Vectoriser', path: 'M3 3h6v6H3z M15 15h6v6h-6z M9 6h3a6 6 0 0 1 6 6v3 M6 9v9h9' },
  {
    name: 'Gommer',
    path: 'M8 20 3 15a2 2 0 0 1 0-3l9-9a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8H8Zm-1-12 10 10M13 20h9',
  },
  { name: 'Convertir Audio', path: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4' },
  { name: 'Imprimer', path: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1' },
]

function App() {
  return (
    <div className="app">
      <aside>
        <div className="brand">
          <img src={scissors} width="48" height="48" alt="" />
          Craft Studio
        </div>
        <nav aria-label="Outils">
          {tools.map(({ name, path }) => (
            <button
              key={name}
              aria-current={name === 'Vectoriser' ? 'page' : undefined}
              disabled={name !== 'Vectoriser'}
            >
              <svg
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
                <path d={path} />
              </svg>
              {name}
            </button>
          ))}
        </nav>
      </aside>
      <header>Craft Studio</header>
      <main>
        <h1>Vectoriser</h1>
        <p>Transformez vos images en tracés vectoriels</p>
      </main>
    </div>
  )
}

export default App
