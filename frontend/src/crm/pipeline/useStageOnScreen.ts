import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useLayout } from '../../lib/layout'
import { prefersReducedMotion } from '../../lib/motion'
import { STAGE_KEYS, stageIndex } from '../stages'
import type { StageKey } from '../types'

/**
 * The stage each visit to the Pipeline was left at, by its entry in the browser's history, so Back
 * returns to it. It's only in memory, so a refresh starts at the first stage again.
 */
const leftAt = new Map<string, StageKey>()

/** A stage with less than this of it below the bar counts as out of sight. */
const LEAST_IN_VIEW = 80

/** From far down a long stage, a short one beside it would be out of sight above: go up to it. */
function bringIntoView(column: Element) {
  // The room kept for the bar (top-bar.css).
  const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  const box = column.getBoundingClientRect()
  if (box.bottom < top + LEAST_IN_VIEW) window.scrollBy(0, box.top - top)
}

/**
 * Which stage a phone shows, one at a time as wide as the board: read from the swipe, and set by a
 * tap on a chip. In the other layouts the board scrolls freely, and the phone's stage is kept.
 */
export function useStageOnScreen() {
  const onPhone = useLayout() === 'phone'
  const { key } = useLocation()
  const [stage, setStage] = useState<StageKey>(() => leftAt.get(key) ?? STAGE_KEYS[0])
  const latest = useRef(stage)
  const board = useRef<HTMLDivElement | null>(null)
  /** The board's width when it was last put at the stage. */
  const placedAt = useRef(0)

  useEffect(() => {
    leftAt.set(key, stage)
  }, [key, stage])

  useEffect(() => {
    const column = onPhone && board.current?.querySelector(`[data-stage="${stage}"]`)
    if (column) bringIntoView(column)
  }, [onPhone, stage])

  /** For the board's `ref`: puts it at the stage when it appears, and when its width changes. */
  const boardRef = useCallback(
    (element: HTMLDivElement | null) => {
      board.current = element
      if (!element || !onPhone) return
      placedAt.current = 0
      const place = () => {
        if (element.clientWidth === placedAt.current) return
        placedAt.current = element.clientWidth
        element.scrollLeft = stageIndex(latest.current) * element.clientWidth
      }
      place()
      const observer = new ResizeObserver(place)
      observer.observe(element)
      return () => {
        observer.disconnect()
        board.current = null
      }
    },
    [onPhone],
  )

  function onScroll() {
    const element = board.current
    if (!onPhone || !element) return
    // As a phone turns, the board scrolls before the layout changes. That isn't a swipe.
    if (element.clientWidth !== placedAt.current) return
    const nearest = STAGE_KEYS[Math.round(element.scrollLeft / element.clientWidth)]
    if (!nearest || nearest === latest.current) return
    latest.current = nearest
    setStage(nearest)
  }

  function showStage(next: StageKey) {
    const element = board.current
    if (!onPhone || !element) return
    element.scrollTo({
      left: stageIndex(next) * element.clientWidth,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  return { stage, boardRef, onScroll, showStage }
}
