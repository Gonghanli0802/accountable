// The part of the window that's in view, for tests: jsdom has no keyboard to cover the rest.
import { vi } from 'vitest'

type Area = { top: number; height: number; scale?: number }

/** Starts with this much in view, and gives a function that changes it. Undo: unstubAllGlobals. */
export function setVisibleArea(first: Area) {
  let area = first
  const listeners = new Set<() => void>()
  vi.stubGlobal('visualViewport', {
    get offsetTop() {
      return area.top
    },
    get height() {
      return area.height
    },
    get scale() {
      return area.scale ?? 1
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })
  const show = (next: Area) => {
    area = next
    listeners.forEach((listener) => listener())
  }
  return Object.assign(show, { listeners: () => listeners.size })
}
