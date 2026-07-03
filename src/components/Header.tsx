import { NavLink } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useEngineStore } from '../store/engineStore'
import { useThemeStore } from '../lib/theme'

const navItems = [
  { to: '/', label: 'Головна', end: true },
  { to: '/playground', label: 'Плейграунд', end: false },
  { to: '/learn', label: 'Навчання', end: false },
  { to: '/compare', label: 'Порівняння', end: false },
  { to: '/history', label: 'Історія', end: false },
  { to: '/about', label: 'Про проєкт', end: false },
]

export function Header() {
  const status = useEngineStore((s) => s.status)
  const versions = useEngineStore((s) => s.versions)
  const bootProgress = useEngineStore((s) => s.bootProgress)

  return (
    <header className="flex items-center gap-6 border-b border-gray-800 px-6 py-3">
      <span className="text-lg font-bold">ML Flow</span>
      <nav className="flex gap-4 text-sm">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              isActive ? 'text-white' : 'text-gray-400 hover:text-gray-200'
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-4 text-xs text-gray-400">
        <EngineIndicator
          status={status}
          sklearn={versions?.sklearn}
          bootPct={bootProgress?.pct}
        />
        <ThemeToggle />
      </div>
    </header>
  )
}

function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme)
  const toggle = useThemeStore((s) => s.toggle)
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Перемкнути тему"
      className="text-gray-400 hover:text-gray-100"
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}

function EngineIndicator({
  status,
  sklearn,
  bootPct,
}: {
  status: string
  sklearn?: string
  bootPct?: number
}) {
  if (status === 'ready') {
    // Optional chaining захищає від render між READY-event і Zustand update
    // (readyListeners → setVersions → setStatus гарантує порядок, guard — на майбутнє).
    return <span className="text-green-400">Готовий{sklearn ? ` (sklearn ${sklearn})` : ''}</span>
  }
  if (status === 'booting' || status === 'restarting') {
    return (
      <span className="flex items-center gap-2">
        <span className="h-2 w-2 animate-pulse rounded-full bg-yellow-400" />
        Завантаження движка…{bootPct !== undefined ? ` ${bootPct}%` : ''}
      </span>
    )
  }
  if (status === 'failed') {
    return <span className="text-red-400">Помилка завантаження движка</span>
  }
  return <span>Движок неактивний</span>
}
