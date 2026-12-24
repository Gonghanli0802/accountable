import { useMemo, useSyncExternalStore } from 'react'

/** The part of the window that's in view: less than all of it while the device's keyboard is open. */
export type VisibleArea = { top: number; height: number }

const NOT_KNOWN = ''

/** As text, so that asking again without a change gives the same value. */
function readVisibleArea(): string {
  const view = window.visualViewport
  // Zooming in by pinching shrinks what's in view too, but it isn't a keyboard.
  if (!view || Math.abs(view.scale - 1) > 0.01) return NOT_KNOWN
  return `${view.offsetTop} ${view.height}`
}

function followVisibleArea(onChange: () => void) {
  const view = window.visualViewport
  view?.addEventListener('resize', onChange)
  view?.addEventListener('scroll', onChange)
  return () => {
    view?.removeEventListener('resize', onChange)
    view?.removeEventListener('scroll', onChange)
  }
}

const followNothing = () => () => {}

/**
 * The part of the window above the device's keyboard, which Safari on an iPhone opens over the page
 * without telling it. Null while it isn't asked for, or when the browser can't say.
 */
export function useVisibleArea(wanted: boolean): VisibleArea | null {
  const area = useSyncExternalStore(wanted ? followVisibleArea : followNothing, () =>
    wanted ? readVisibleArea() : NOT_KNOWN,
  )
  return useMemo(() => {
    if (area === NOT_KNOWN) return null
    const [top, height] = area.split(' ').map(Number)
    return { top, height }
  }, [area])
}
