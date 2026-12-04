import { describe, expect, it } from 'vitest'
import { monthRows } from './months'

describe('monthRows', () => {
  it('gives six rows with short month labels, oldest first, with zeros kept', () => {
    const rows = monthRows([
      { month: '2026-12', revenue_won: 54000, deals_won: 1, deals_lost: 0 },
      { month: '2026-07', revenue_won: 72000, deals_won: 1, deals_lost: 0 },
      { month: '2026-08', revenue_won: 0, deals_won: 0, deals_lost: 1 },
      { month: '2026-09', revenue_won: 38000, deals_won: 1, deals_lost: 0 },
      { month: '2026-10', revenue_won: 12000, deals_won: 1, deals_lost: 1 },
      { month: '2026-11', revenue_won: 0, deals_won: 0, deals_lost: 0 },
    ])
    expect(rows.map((r) => r.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
    expect(rows.map((r) => r.revenue)).toEqual([72000, 0, 38000, 12000, 0, 54000])
    expect(rows[4]).toMatchObject({ won: 0, lost: 0, revenue: 0, longLabel: 'November 2026' })
  })
  it('crosses the new year', () => {
    const rows = monthRows([
      { month: '2027-01', revenue_won: 0, deals_won: 0, deals_lost: 0 },
      { month: '2026-12', revenue_won: 0, deals_won: 0, deals_lost: 0 },
    ])
    expect(rows.map((r) => r.label)).toEqual(['Dec', 'Jan'])
  })
})
