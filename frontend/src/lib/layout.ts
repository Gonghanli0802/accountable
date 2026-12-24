/** Which of the three layouts the window gets, from its width alone (docs/specs/screen-sizes.md). */
import { useSyncExternalStore } from 'react'

/** Where the layout changes, in px. The stylesheets can't import these, so they repeat them. */
export const TABLET_FROM = 744
/** From here a tablet's search box is always open, and the dashboard's last row is side by side. */
export const WIDE_TABLET_FROM = 1100
export const COMPUTER_FROM = 1280

export type Layout = 'phone' | 'tablet' | 'computer'

// Media queries rather than window.innerWidth, so the parts and the styles always switch together,
// and a phone's browser zooming out can't change the answer.
const narrowerThan = (width: number) => window.matchMedia(`(width < ${width}px)`)

const onCrossing =
  (...widths: number[]) =>
  (onChange: () => void) => {
    const queries = widths.map(narrowerThan)
    queries.forEach((query) => query.addEventListener('change', onChange))
    return () => queries.forEach((query) => query.removeEventListener('change', onChange))
  }

const onLayoutChange = onCrossing(TABLET_FROM, COMPUTER_FROM)
const onWideTabletChange = onCrossing(WIDE_TABLET_FROM)

function currentLayout(): Layout {
  if (narrowerThan(TABLET_FROM).matches) return 'phone'
  return narrowerThan(COMPUTER_FROM).matches ? 'tablet' : 'computer'
}

/** The window's layout, kept up to date as its width changes. */
export const useLayout = (): Layout => useSyncExternalStore(onLayoutChange, currentLayout)

/** True from 1100px up, where the bar has room for the search box. */
export const useRoomForSearch = (): boolean =>
  useSyncExternalStore(onWideTabletChange, () => !narrowerThan(WIDE_TABLET_FROM).matches)
