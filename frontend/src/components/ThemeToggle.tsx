import * as Tooltip from '@radix-ui/react-tooltip'
import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { applyTheme, currentTheme, saveTheme, type Theme } from '../lib/theme'

const OTHER: Record<Theme, Theme> = { light: 'dark', dark: 'light' }

/** The light and dark switch at the foot of the rail. It shows the mode it switches to. */
export function ThemeToggle() {
  // Start from what the page already shows: index.html set it before React ran.
  const [theme, setTheme] = useState(currentTheme)
  const next = OTHER[theme]
  const label = `Switch to ${next} mode`
  const Icon = next === 'dark' ? Moon : Sun

  function toggle() {
    applyTheme(next)
    saveTheme(next)
    setTheme(next)
  }

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className="rail-item theme-toggle"
          aria-label={label}
          onClick={toggle}
        >
          <Icon size={20} aria-hidden="true" />
          <span aria-hidden="true">{next === 'dark' ? 'Dark' : 'Light'}</span>
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={8} className="tooltip">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
