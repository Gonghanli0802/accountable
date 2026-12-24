import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setVisibleArea } from '../test/visibleArea'
import { useVisibleArea } from './visibleArea'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useVisibleArea', () => {
  it('follows the space left as the keyboard opens and closes', () => {
    const show = setVisibleArea({ top: 0, height: 844 })
    const { result } = renderHook(() => useVisibleArea(true))
    expect(result.current).toEqual({ top: 0, height: 844 })
    act(() => show({ top: 60, height: 460 }))
    expect(result.current).toEqual({ top: 60, height: 460 })
    act(() => show({ top: 0, height: 844 }))
    expect(result.current).toEqual({ top: 0, height: 844 })
  })

  it("doesn't take pinching to zoom for a keyboard", () => {
    const show = setVisibleArea({ top: 0, height: 844 })
    const { result } = renderHook(() => useVisibleArea(true))
    act(() => show({ top: 200, height: 422, scale: 2 }))
    expect(result.current).toBeNull()
  })

  it('says nothing, and listens to nothing, until it is wanted', () => {
    const show = setVisibleArea({ top: 0, height: 460 })
    const { result, rerender } = renderHook(({ wanted }) => useVisibleArea(wanted), {
      initialProps: { wanted: false },
    })
    expect(result.current).toBeNull()
    expect(show.listeners()).toBe(0)
    rerender({ wanted: true })
    expect(result.current).toEqual({ top: 0, height: 460 })
    rerender({ wanted: false })
    expect(result.current).toBeNull()
    expect(show.listeners()).toBe(0)
  })

  it('says nothing in a browser that can’t tell', () => {
    vi.stubGlobal('visualViewport', undefined)
    const { result } = renderHook(() => useVisibleArea(true))
    expect(result.current).toBeNull()
  })
})
