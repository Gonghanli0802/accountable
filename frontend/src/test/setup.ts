// Shared setup for the Vitest tests: jest-dom's matchers, and a clean page after each test.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { connectSession } from '../lib/api'
import { setTeamTimeZone } from '../lib/clock'

afterEach(() => {
  cleanup()
  connectSession(null)
  setTeamTimeZone(null)
  localStorage.clear()
})

// jsdom lacks a few browser APIs that Recharts, Radix and the dashboard use.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList
