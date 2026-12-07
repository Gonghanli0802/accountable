/** Light or dark mode: kept in this browser's local storage, shown as `data-theme` on <html>. */
export type Theme = 'light' | 'dark'

// index.html reads the same key before the app loads, so the page never flashes light.
export const THEME_KEY = 'accountable-theme'

/** The mode chosen last in this browser: light unless dark was chosen. */
export function storedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Remembers the mode; if the browser won't store it, it lasts until the page closes. */
export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Nothing to tell the user: the toggle still works for this page.
  }
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  // index.html sets color-scheme inline for the first frame; from here tokens.css decides.
  root.style.removeProperty('color-scheme')
}

/** The mode the page shows now, as index.html or the toggle set it. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}
