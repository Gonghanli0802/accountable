import { describe, expect, it } from 'vitest'
import { funnelView } from './funnel'
import type { FunnelCount, StageKey } from './types'

const KEYS: StageKey[] = [
  'intro_call',
  'follow_up_intro_call',
  'demo',
  'pilot_planning_pricing',
  'pilot_results',
  'procurement_contracting',
  'won',
]

function counts(reached: number[], lost: number[] = []): FunnelCount[] {
  return reached.map((n, i) => ({
    stage: KEYS[i],
    reached: n,
    value: n * 1000,
    still_here: 0,
    lost_here: lost[i] ?? 0,
  }))
}

// The sample data: 12, 11, 9, 8, 7, 5, 4, lost at Follow-up Intro Call and at Pilot & Results.
const SAMPLE = counts([12, 11, 9, 8, 7, 5, 4], [0, 1, 0, 0, 1, 0, 0])

describe('funnelView widths', () => {
  it('is 40% for none and 100% for the most, scaled in between', () => {
    const { bars } = funnelView(counts([10, 5, 0, 0, 0, 0, 0]))
    expect(bars.map((b) => b.width)).toEqual([100, 70, 40, 40, 40, 40, 40])
  })
  it('starts from the narrowest width asked for, still up to 100%', () => {
    const { bars } = funnelView(counts([10, 5, 0, 0, 0, 0, 0]), 65)
    expect(bars.map((b) => b.width)).toEqual([100, 82.5, 65, 65, 65, 65, 65])
    const none = funnelView(counts([0, 0, 0, 0, 0, 0, 0]), 65)
    expect(none.bars.every((b) => b.width === 65)).toBe(true)
  })
  it('is 40% everywhere when there are no deals', () => {
    expect(funnelView(counts([0, 0, 0, 0, 0, 0, 0])).bars.every((b) => b.width === 40)).toBe(true)
  })
})

describe('funnelView chips', () => {
  it('shows the share moved on and the number lost', () => {
    const { chips } = funnelView(SAMPLE)
    expect(chips.map((c) => c.label)).toEqual([
      '↓ 92% moved on',
      '↓ 82% moved on · 1 lost',
      '↓ 89% moved on',
      '↓ 88% moved on',
      '↓ 71% moved on · 1 lost',
      '↓ 80% moved on',
    ])
  })
  it('marks the lowest share as the biggest drop: the chip under Pilot & Results', () => {
    const { chips } = funnelView(SAMPLE)
    expect(chips.filter((c) => c.biggestDrop)).toHaveLength(1)
    expect(chips[4].biggestDrop).toBe(true)
    expect(chips[4].label).toBe('↓ 71% moved on · 1 lost')
    expect(chips[0].label).toBe('↓ 92% moved on')
  })
  it('picks the earlier stage on a tie', () => {
    const tie = funnelView(counts([8, 4, 2, 2, 2, 2, 2]))
    expect(tie.chips[0].share).toBe(50)
    expect(tie.chips[1].share).toBe(50)
    expect(tie.chips.findIndex((c) => c.biggestDrop)).toBe(0)
  })
  it('has no biggest drop when nothing dropped', () => {
    const { chips } = funnelView(counts([3, 3, 3, 3, 3, 3, 3]))
    expect(chips.some((c) => c.biggestDrop)).toBe(false)
    expect(chips[0].label).toBe('↓ 100% moved on')
  })
  it('gives no share after a stage with no deals', () => {
    const { chips } = funnelView(counts([2, 0, 0, 0, 0, 0, 0]))
    expect(chips[0].share).toBe(0)
    expect(chips[1].share).toBeNull()
    expect(chips[1].label).toBeNull()
    expect(chips[0].biggestDrop).toBe(true)
  })
  it('leaves out "· 0 lost"', () => {
    expect(funnelView(SAMPLE).chips.every((c) => !c.label?.includes('0 lost'))).toBe(true)
  })
})

describe('funnelView bars', () => {
  it('knows how many moved on from each stage', () => {
    const { bars } = funnelView(SAMPLE)
    expect(bars[0].movedOn).toBe(11)
    expect(bars[6].movedOn).toBeNull()
  })
})
