import { useCallback } from 'react'

/**
 * For a chart's box: a tap anywhere else hides the month's figure, which the chart library leaves
 * showing by touch. A mouse hides it by leaving, so this does the same for it: the library then
 * clears the figure, its line and its point together.
 */
export function useHideOnTapElsewhere() {
  return useCallback((box: HTMLElement | null) => {
    if (!box) return
    const hide = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || box.contains(event.target as Node)) return
      const chart = box.querySelector('.recharts-wrapper')
      chart?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
    }
    document.addEventListener('pointerdown', hide)
    return () => document.removeEventListener('pointerdown', hide)
  }, [])
}
