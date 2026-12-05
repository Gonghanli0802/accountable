import { describe, expect, it } from 'vitest'
import { applyMove, expectedRevenue, groupByStage, sums, totals } from './board'
import type { StageKey } from './types'

type D = {
  id: number
  name: string
  stage: StageKey
  position: number
  probability: number
  close_date: string
  value: number
}

let nextId = 1
function deal(name: string, stage: StageKey, position: number, extra: Partial<D> = {}): D {
  return {
    id: nextId++,
    name,
    stage,
    position,
    probability: 20,
    close_date: '2026-12-31',
    value: 1000,
    ...extra,
  }
}

/** Demo: A, B, C. Pilot & Results: X, Y. The same board as test_positions.py. */
function board() {
  nextId = 1
  return [
    deal('A', 'demo', 0),
    deal('B', 'demo', 1),
    deal('C', 'demo', 2),
    deal('X', 'pilot_results', 0, { probability: 60 }),
    deal('Y', 'pilot_results', 1, { probability: 60 }),
  ]
}

const idOf = (deals: D[], name: string) => deals.find((d) => d.name === name)!.id

function column(deals: D[], stage: StageKey) {
  return groupByStage(deals)[stage].map((d) => d.name)
}

function positions(deals: D[], stage: StageKey) {
  return groupByStage(deals)[stage].map((d) => d.position)
}

describe('applyMove matches the backend', () => {
  it.each([
    [0, ['B', 'X', 'Y']],
    [1, ['X', 'B', 'Y']],
    [2, ['X', 'Y', 'B']],
    [99, ['X', 'Y', 'B']],
  ])('to another column at index %i', (index, expected) => {
    const deals = board()
    const moved = applyMove(deals, idOf(deals, 'B'), 'pilot_results', index)
    expect(column(moved, 'pilot_results')).toEqual(expected)
    expect(column(moved, 'demo')).toEqual(['A', 'C'])
    expect(positions(moved, 'pilot_results')).toEqual([0, 1, 2])
    expect(positions(moved, 'demo')).toEqual([0, 1])
  })

  it.each([
    ['C', 0, ['C', 'A', 'B']],
    ['A', 1, ['B', 'A', 'C']],
    ['A', 2, ['B', 'C', 'A']],
    ['B', 0, ['B', 'A', 'C']],
    ['A', 99, ['B', 'C', 'A']],
  ])('within the same column: %s to %i', (name, index, expected) => {
    const deals = board()
    const moved = applyMove(deals, idOf(deals, name as string), 'demo', index as number)
    expect(column(moved, 'demo')).toEqual(expected)
    expect(positions(moved, 'demo')).toEqual([0, 1, 2])
  })

  it('into an empty column', () => {
    const deals = board()
    const moved = applyMove(deals, idOf(deals, 'A'), 'won', 3, '2026-12-03')
    expect(column(moved, 'won')).toEqual(['A'])
    expect(positions(moved, 'won')).toEqual([0])
    expect(positions(moved, 'demo')).toEqual([0, 1])
  })

  it('takes the new stage’s usual probability, and today as the close date for Won or Lost', () => {
    const deals = board()
    const moved = applyMove(deals, idOf(deals, 'A'), 'won', 0, '2026-12-03')
    const a = moved.find((d) => d.name === 'A')!
    expect(a).toMatchObject({ stage: 'won', probability: 100, close_date: '2026-12-03' })
    const within = applyMove(deals, idOf(deals, 'A'), 'demo', 2)
    expect(within.find((d) => d.name === 'A')!.probability).toBe(20)
  })

  it('leaves the deals it was given unchanged', () => {
    const deals = board()
    const before = JSON.stringify(deals)
    applyMove(deals, idOf(deals, 'B'), 'pilot_results', 0)
    expect(JSON.stringify(deals)).toBe(before)
  })
})

describe('totals', () => {
  it('leaves out Won and Lost and rounds expected revenue', () => {
    nextId = 1
    const deals = [
      deal('a', 'demo', 0, { value: 33333, probability: 61 }),
      deal('b', 'intro_call', 0, { value: 10001, probability: 5 }),
      deal('c', 'won', 0, { value: 50000, probability: 100 }),
      deal('d', 'lost', 0, { value: 9000, probability: 0 }),
    ]
    // 33333 × 61% + 10001 × 5% = 20333.13 + 500.05 = 20833.18
    expect(totals(deals)).toEqual({ count: 2, value: 43334, expected: 20833 })
    expect(sums([{ value: 50, probability: 1 }]).expected).toBe(1)
  })
  it('gives one deal’s expected revenue to the dollar', () => {
    expect(expectedRevenue({ value: 33333, probability: 61 })).toBe(20333)
    expect(expectedRevenue({ value: 50, probability: 1 })).toBe(1)
  })
})

describe('groupByStage', () => {
  it('returns all eight columns, empty ones included, in position order', () => {
    nextId = 1
    const columns = groupByStage([deal('second', 'demo', 1), deal('first', 'demo', 0)])
    expect(Object.keys(columns)).toHaveLength(8)
    expect(columns.won).toEqual([])
    expect(columns.demo.map((d) => d.name)).toEqual(['first', 'second'])
  })
})
