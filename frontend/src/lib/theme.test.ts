import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_KEY, applyTheme, chooseTheme, currentTheme, saveTheme, storedTheme } from './theme'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  delete document.documentElement.dataset.theme
  document.documentElement.removeAttribute('style')
})

const storageRefuses = () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('SecurityError')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError')
  })
}

describe('storedTheme', () => {
  it('is light when nothing is stored', () => {
    expect(storedTheme()).toBe('light')
  })

  it('is light when something unknown is stored', () => {
    localStorage.setItem(THEME_KEY, 'sepia')
    expect(storedTheme()).toBe('light')
  })

  it.each(['light', 'dark', 'system'])('reads back %s', (theme) => {
    localStorage.setItem(THEME_KEY, theme)
    expect(storedTheme()).toBe(theme)
  })

  it('is light when the browser refuses storage', () => {
    storageRefuses()
    expect(storedTheme()).toBe('light')
  })
})

describe('saveTheme', () => {
  it('stores the choice under accountable-theme', () => {
    saveTheme('dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')
    saveTheme('light')
    expect(storedTheme()).toBe('light')
  })

  it("doesn't throw when the browser refuses storage", () => {
    storageRefuses()
    expect(() => saveTheme('dark')).not.toThrow()
  })
})

/** A device whose light or dark setting the test can change. */
function device(dark: boolean) {
  const listeners = new Set<() => void>()
  const media = {
    matches: dark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
    expect(query).toBe('(prefers-color-scheme: dark)')
    return media as unknown as MediaQueryList
  })
  return {
    turn(nowDark: boolean) {
      media.matches = nowDark
      listeners.forEach((listener) => listener())
    },
    listening: () => listeners.size,
  }
}

const mode = () => document.documentElement.dataset.theme

describe('applyTheme', () => {
  it('sets and changes data-theme on <html>', () => {
    applyTheme('dark')
    expect(mode()).toBe('dark')
    applyTheme('light')
    expect(mode()).toBe('light')
  })

  it("leaves color-scheme to the tokens once the first frame's inline value has done its job", () => {
    document.documentElement.style.colorScheme = 'dark'
    applyTheme('light')
    expect(document.documentElement.style.colorScheme).toBe('')
  })

  it("follows the device's setting with System, and its changes while the page is open", () => {
    const phone = device(true)
    applyTheme('system')
    expect(mode()).toBe('dark')
    phone.turn(false)
    expect(mode()).toBe('light')
    phone.turn(true)
    expect(mode()).toBe('dark')
  })

  it('stops following the device once Light is picked', () => {
    const phone = device(false)
    applyTheme('system')
    expect(phone.listening()).toBe(1)
    applyTheme('light')
    expect(phone.listening()).toBe(0)
    phone.turn(true)
    expect(mode()).toBe('light')
  })
})

describe('chooseTheme and currentTheme', () => {
  it('shows the theme, remembers it, and reads it back', () => {
    device(true)
    chooseTheme('system')
    expect(mode()).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('system')
    expect(currentTheme()).toBe('system')
    chooseTheme('light')
    expect(currentTheme()).toBe('light')
  })

  it("still switches when the browser won't store the choice", () => {
    storageRefuses()
    chooseTheme('dark')
    expect(mode()).toBe('dark')
    expect(currentTheme()).toBe('dark')
  })
})
