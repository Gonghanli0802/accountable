import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_KEY, applyTheme, currentTheme, saveTheme, storedTheme } from './theme'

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

  it('is dark when dark is stored', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    expect(storedTheme()).toBe('dark')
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

describe('applyTheme and currentTheme', () => {
  it('is light before any mode is applied', () => {
    expect(currentTheme()).toBe('light')
  })

  it('sets and changes data-theme on <html>, and reads it back', () => {
    applyTheme('dark')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(currentTheme()).toBe('dark')
    applyTheme('light')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(currentTheme()).toBe('light')
  })

  it("leaves color-scheme to the tokens once the first frame's inline value has done its job", () => {
    document.documentElement.style.colorScheme = 'dark'
    applyTheme('light')
    expect(document.documentElement.style.colorScheme).toBe('')
  })
})
