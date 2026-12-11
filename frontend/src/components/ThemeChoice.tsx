import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { chooseTheme, currentTheme, type Theme } from '../lib/theme'

const CHOICES: { theme: Theme; label: string; icon: LucideIcon }[] = [
  { theme: 'light', label: 'Light', icon: Sun },
  { theme: 'dark', label: 'Dark', icon: Moon },
  { theme: 'system', label: 'System', icon: Monitor },
]

/**
 * Light, Dark and System as native radio buttons, so the left and right arrows move and pick,
 * shown as three choices side by side. Picking one switches the whole app at once.
 */
export function ThemeChoice() {
  const [theme, setTheme] = useState(currentTheme)
  const caption = useId()

  function pick(next: Theme) {
    chooseTheme(next)
    setTheme(next)
  }

  return (
    <div className="theme-choice">
      <div className="menu-caption" id={caption}>
        Theme
      </div>
      <div className="theme-track" role="radiogroup" aria-labelledby={caption}>
        {CHOICES.map(({ theme: value, label, icon: Icon }) => (
          <label key={value} className={value === theme ? 'theme-option on' : 'theme-option'}>
            <input
              type="radio"
              name="theme"
              value={value}
              checked={value === theme}
              onChange={() => pick(value)}
              className="visually-hidden"
            />
            <Icon size={16} aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </div>
  )
}
