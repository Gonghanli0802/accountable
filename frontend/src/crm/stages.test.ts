import { describe, expect, it } from 'vitest'
import { OPEN_STAGES, STAGES, stageInk, usualProbability } from './stages'

describe('stages', () => {
  it('has the eight stages in order with their probabilities', () => {
    expect(STAGES.map((s) => [s.name, s.probability])).toEqual([
      ['Intro Call', 5],
      ['Follow-up Intro Call', 10],
      ['Demo', 20],
      ['Pilot Planning & Pricing', 40],
      ['Pilot & Results', 60],
      ['Procurement & Contracting', 85],
      ['Won', 100],
      ['Lost', 0],
    ])
    expect(OPEN_STAGES).toHaveLength(6)
    expect(usualProbability('demo')).toBe(20)
  })
  it('uses Midnight on light badges and white on dark ones', () => {
    expect(stageInk('intro_call')).toBe('#073B4C')
    expect(stageInk('pilot_planning_pricing')).toBe('#073B4C')
    expect(stageInk('pilot_results')).toBe('#FFFFFF')
    expect(stageInk('procurement_contracting')).toBe('#FFFFFF')
    expect(stageInk('won')).toBe('#073B4C')
    expect(stageInk('lost')).toBe('#073B4C')
  })
})
