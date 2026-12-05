/** The pipeline board: columns, moves and totals. */
import { STAGE_KEYS, isOpen, usualProbability } from './stages'
import type { Deal, StageKey } from './types'

type Movable = Pick<Deal, 'id' | 'stage' | 'position' | 'probability' | 'close_date'>

/** All eight columns, empty ones included, each in position order. */
export function groupByStage<D extends Pick<Deal, 'id' | 'stage' | 'position'>>(
  deals: D[],
): Record<StageKey, D[]> {
  const columns = Object.fromEntries(STAGE_KEYS.map((key) => [key, [] as D[]])) as Record<
    StageKey,
    D[]
  >
  for (const deal of deals) columns[deal.stage]?.push(deal)
  for (const key of STAGE_KEYS) columns[key].sort((a, b) => a.position - b.position || a.id - b.id)
  return columns
}

/**
 * The same move as the backend's: take the deal out of its column, put it at `index` in the new one
 * (clamped to the column), and renumber both columns from 0. A move to another column takes the new
 * stage's usual probability, and Won or Lost take today's close date, as the stage rules do.
 */
export function applyMove<D extends Movable>(
  deals: D[],
  id: number,
  stage: StageKey,
  index: number,
  today?: string,
): D[] {
  const moving = deals.find((d) => d.id === id)
  if (!moving) return deals
  const fromStage = moving.stage
  const columns = groupByStage(deals)
  const from = columns[fromStage].filter((d) => d.id !== id)
  const changesStage = fromStage !== stage
  let moved: D = moving
  if (changesStage) {
    moved = { ...moving, stage, probability: usualProbability(stage) }
    if (!isOpen(stage) && today) moved = { ...moved, close_date: today }
  }
  const to = changesStage ? [...columns[stage]] : from
  to.splice(Math.max(0, Math.min(index, to.length)), 0, moved)

  const positions = new Map<number, { stage: StageKey; position: number }>()
  from.forEach((d, i) => positions.set(d.id, { stage: fromStage, position: i }))
  to.forEach((d, i) => positions.set(d.id, { stage, position: i }))
  return deals.map((d) => {
    const place = positions.get(d.id)
    if (!place) return d
    const base = d.id === id ? moved : d
    return base.stage === place.stage && base.position === place.position
      ? base
      : { ...base, ...place }
  })
}

/** One deal's expected revenue: value × probability, rounded to the dollar. */
export function expectedRevenue(deal: Pick<Deal, 'value' | 'probability'>): number {
  return Math.round((deal.value * deal.probability) / 100)
}

/** Value and expected revenue (value × probability, rounded to the dollar). */
export function sums(deals: Pick<Deal, 'value' | 'probability'>[]): {
  count: number
  value: number
  expected: number
} {
  return {
    count: deals.length,
    value: deals.reduce((total, d) => total + d.value, 0),
    expected: Math.round(deals.reduce((total, d) => total + d.value * d.probability, 0) / 100),
  }
}

/** The open pipeline's totals. Won and Lost are left out. */
export function totals(deals: Pick<Deal, 'stage' | 'value' | 'probability'>[]) {
  return sums(deals.filter((d) => isOpen(d.stage)))
}
