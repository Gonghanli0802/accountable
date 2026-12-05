import { afterEach, describe, expect, it, vi } from 'vitest'
import { chartAnimation } from './motion'

function prefersReducedMotion(reduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query === '(prefers-reduced-motion: reduce)',
    media: query,
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('chartAnimation', () => {
  it('animates briefly when the computer does not ask for reduced motion', () => {
    prefersReducedMotion(false)
    expect(chartAnimation()).toEqual({ isAnimationActive: true, animationDuration: 300 })
  })

  it('turns animation off when the computer asks for reduced motion', () => {
    prefersReducedMotion(true)
    expect(chartAnimation()).toEqual({ isAnimationActive: false, animationDuration: 300 })
  })

  it('animates when the browser cannot report a motion preference', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(chartAnimation().isAnimationActive).toBe(true)
  })

  it('animates when there is no window, as when rendering outside a browser', () => {
    vi.stubGlobal('window', undefined)
    const animation = chartAnimation()
    vi.unstubAllGlobals()
    expect(animation.isAnimationActive).toBe(true)
  })
})
