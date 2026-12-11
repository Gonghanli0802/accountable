/**
 * The theme: Light, Dark or System, kept in this browser's local storage (decision 13). The mode
 * it gives, light or dark, is shown as `data-theme` on <html>.
 */
export type Theme = 'light' | 'dark' | 'system'
export type Mode = 'light' | 'dark'

export const THEMES: Theme[] = ['light', 'dark', 'system']

// index.html reads the same key before the app loads, so the page never flashes the wrong mode.
export const THEME_KEY = 'accountable-theme'

const DARK_DEVICE = '(prefers-color-scheme: dark)'

const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme)

/** The theme picked last in this browser: light when nothing, or something unknown, is stored. */
export function storedTheme(): Theme {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return isTheme(value) ? value : 'light'
  } catch {
    return 'light'
  }
}

/** Remembers the theme; if the browser won't store it, it lasts until the page closes. */
export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Nothing to tell the user: the choice still works for this page.
  }
}

function showMode(mode: Mode) {
  const root = document.documentElement
  root.dataset.theme = mode
  // index.html sets color-scheme inline for the first frame; from here tokens.css decides.
  root.style.removeProperty('color-scheme')
}

let applied: Theme | null = null
let stopFollowing: (() => void) | null = null

/** Shows a theme. System follows the device's setting, and its changes, until another is picked. */
export function applyTheme(theme: Theme) {
  stopFollowing?.()
  stopFollowing = null
  applied = theme
  if (theme !== 'system') return showMode(theme)
  const device = window.matchMedia(DARK_DEVICE)
  const follow = () => showMode(device.matches ? 'dark' : 'light')
  follow()
  device.addEventListener('change', follow)
  stopFollowing = () => device.removeEventListener('change', follow)
}

/** Picks a theme: shows it at once and remembers it. */
export function chooseTheme(theme: Theme) {
  applyTheme(theme)
  saveTheme(theme)
}

/** The theme picked, as main.tsx or the menu applied it. */
export function currentTheme(): Theme {
  return applied ?? storedTheme()
}
