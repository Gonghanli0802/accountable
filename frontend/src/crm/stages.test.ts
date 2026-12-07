import { describe, expect, it } from 'vitest'
import {
  OPEN_STAGES,
  STAGES,
  STAGE_KEYS,
  isOpen,
  stageIndex,
  stageInk,
  stageName,
  usualProbability,
} from './stages'
import { contrast, resolve } from '../test/tokens'
import type { StageKey } from './types'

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
  it('names a stage, places it and says whether it is open', () => {
    expect(stageName('pilot_results')).toBe('Pilot & Results')
    expect(stageIndex('intro_call')).toBe(0)
    expect(stageIndex('lost')).toBe(7)
    expect(isOpen('demo')).toBe(true)
    expect(isOpen('won')).toBe(false)
  })
  it('uses Midnight on light badges and white on dark ones', () => {
    expect(stageInk('intro_call')).toBe('var(--midnight)')
    expect(stageInk('pilot_planning_pricing')).toBe('var(--midnight)')
    expect(stageInk('pilot_results')).toBe('var(--white)')
    expect(stageInk('procurement_contracting')).toBe('var(--white)')
    expect(stageInk('won')).toBe('var(--midnight)')
    expect(stageInk('lost')).toBe('var(--midnight)')
  })
  it('gives every badge text WCAG AA contrast (4.5:1) in both modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      for (const s of STAGES) {
        const ink = resolve(stageInk(s.key), mode)
        expect(contrast(s.color, ink), `${s.name}, ${mode}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('has the same keys as the StageKey type', () => {
    // `satisfies` fails the type check if a key is missing from this object or isn't a StageKey.
    const everyKey = {
      intro_call: true,
      follow_up_intro_call: true,
      demo: true,
      pilot_planning_pricing: true,
      pilot_results: true,
      procurement_contracting: true,
      won: true,
      lost: true,
    } satisfies Record<StageKey, true>
    expect(STAGE_KEYS).toEqual(Object.keys(everyKey))
  })
})
