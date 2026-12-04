import { describe, expect, it } from 'vitest'
import { followUpGroup, isLate, isOverdue, isSetByHand } from './rules'

const today = '2026-12-03'

describe('isLate', () => {
  it('is late when open with a close date before today', () => {
    expect(isLate({ stage: 'demo', close_date: '2026-12-02' }, today)).toBe(true)
  })
  it('is not late on the close date itself or after', () => {
    expect(isLate({ stage: 'demo', close_date: '2026-12-03' }, today)).toBe(false)
    expect(isLate({ stage: 'demo', close_date: '2026-12-04' }, today)).toBe(false)
  })
  it('is never late when Won or Lost', () => {
    expect(isLate({ stage: 'won', close_date: '2026-01-01' }, today)).toBe(false)
    expect(isLate({ stage: 'lost', close_date: '2026-01-01' }, today)).toBe(false)
  })
})

describe('isOverdue', () => {
  it('is overdue when not done with a follow-up date before today', () => {
    expect(isOverdue({ follow_up_date: '2026-12-02', done: false }, today)).toBe(true)
    expect(isOverdue({ follow_up_date: '2026-12-03', done: false }, today)).toBe(false)
    expect(isOverdue({ follow_up_date: '2026-12-04', done: false }, today)).toBe(false)
    expect(isOverdue({ follow_up_date: '2026-12-02', done: true }, today)).toBe(false)
    expect(isOverdue({ follow_up_date: null, done: false }, today)).toBe(false)
  })
})

describe('followUpGroup', () => {
  it('groups by date', () => {
    expect(followUpGroup({ follow_up_date: '2026-12-02', done: false }, today)).toBe('overdue')
    expect(followUpGroup({ follow_up_date: '2026-12-03', done: false }, today)).toBe('today')
    expect(followUpGroup({ follow_up_date: '2026-12-10', done: false }, today)).toBe('coming_up')
    expect(followUpGroup({ follow_up_date: '2026-12-11', done: false }, today)).toBeNull()
  })
  it('leaves out done ones and activities with no follow-up', () => {
    expect(followUpGroup({ follow_up_date: '2026-12-02', done: true }, today)).toBeNull()
    expect(followUpGroup({ follow_up_date: null, done: false }, today)).toBeNull()
  })
})

describe('isSetByHand', () => {
  it('is true only when the probability differs from the stage’s usual one', () => {
    expect(isSetByHand({ stage: 'pilot_planning_pricing', probability: 45 })).toBe(true)
    expect(isSetByHand({ stage: 'pilot_planning_pricing', probability: 40 })).toBe(false)
    expect(isSetByHand({ stage: 'won', probability: 100 })).toBe(false)
  })
})
