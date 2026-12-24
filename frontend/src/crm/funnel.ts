/** The funnel's bars and chips, worked out from the backend's counts. */
import type { FunnelCount, StageKey } from './types'

export type FunnelBar = {
  stage: StageKey
  reached: number
  value: number
  stillHere: number
  lostHere: number
  /** How many reached the next stage, or null for the last bar. */
  movedOn: number | null
  /** The bar's width, in percent: from the narrowest for none to 100 for the most. */
  width: number
}

export type FunnelChip = {
  /** The share of this stage's deals that reached the next one, or null when this stage had none. */
  share: number | null
  lost: number
  label: string | null
  biggestDrop: boolean
}

/** Wide enough for the longest stage name with its count and value beside it, on a computer. */
const NARROWEST = 40

/** Bars, and the chip under each bar but the last. `narrowest` is the width of a bar for no deals. */
export function funnelView(
  counts: FunnelCount[],
  narrowest = NARROWEST,
): { bars: FunnelBar[]; chips: FunnelChip[] } {
  const most = Math.max(0, ...counts.map((c) => c.reached))
  const bars = counts.map((c, i) => ({
    stage: c.stage,
    reached: c.reached,
    value: c.value,
    stillHere: c.still_here,
    lostHere: c.lost_here,
    movedOn: i < counts.length - 1 ? counts[i + 1].reached : null,
    width: most === 0 ? narrowest : narrowest + ((100 - narrowest) * c.reached) / most,
  }))
  // The chip under a stage counts the deals lost at that stage, since those are the ones that didn't move on from it.
  const chips: FunnelChip[] = counts.slice(0, -1).map((c, i) => {
    const share = c.reached === 0 ? null : Math.round((100 * counts[i + 1].reached) / c.reached)
    const label =
      share === null
        ? null
        : `↓ ${share}% moved on` + (c.lost_here > 0 ? ` · ${c.lost_here} lost` : '')
    return { share, lost: c.lost_here, label, biggestDrop: false }
  })
  let worst = -1
  chips.forEach((chip, i) => {
    if (chip.share === null || chip.share >= 100) return
    if (worst === -1 || chip.share < chips[worst].share!) worst = i
  })
  if (worst >= 0) chips[worst].biggestDrop = true
  return { bars, chips }
}
