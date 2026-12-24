import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { setWindowWidth } from '../test/layout'
import { useLayout, useRoomForSearch } from './layout'

describe('useLayout', () => {
  it.each([
    [375, 'phone'],
    [743, 'phone'],
    [744, 'tablet'],
    [1099, 'tablet'],
    [1100, 'tablet'],
    [1279, 'tablet'],
    [1280, 'computer'],
  ])('at %ipx is %s', (width, layout) => {
    setWindowWidth(width)
    expect(renderHook(useLayout).result.current).toBe(layout)
  })

  it('follows a change of width, there and back', () => {
    setWindowWidth(390)
    const { result } = renderHook(useLayout)
    expect(result.current).toBe('phone')
    setWindowWidth(844)
    expect(result.current).toBe('tablet')
    setWindowWidth(1366)
    expect(result.current).toBe('computer')
    setWindowWidth(1024)
    expect(result.current).toBe('tablet')
    setWindowWidth(390)
    expect(result.current).toBe('phone')
  })

  it("doesn't draw again while the width stays inside one layout", () => {
    setWindowWidth(800)
    let draws = 0
    renderHook(() => {
      draws += 1
      return useLayout()
    })
    setWindowWidth(1200)
    expect(draws).toBe(1)
  })
})

describe('useRoomForSearch', () => {
  it('is true from 1100px up, and follows a change of width', () => {
    setWindowWidth(1099)
    const { result } = renderHook(useRoomForSearch)
    expect(result.current).toBe(false)
    setWindowWidth(1100)
    expect(result.current).toBe(true)
  })
})
