/** The dashboard's six months as chart rows. */
import { format, parseISO } from 'date-fns'
import type { MonthCount } from './types'

export type MonthRow = {
  month: string
  /** "Jul" */
  label: string
  /** "July 2026", for tooltips */
  longLabel: string
  revenue: number
  won: number
  lost: number
}

export function monthRows(months: MonthCount[]): MonthRow[] {
  return [...months]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => {
      const date = parseISO(`${m.month}-01`)
      return {
        month: m.month,
        label: format(date, 'MMM'),
        longLabel: format(date, 'MMMM yyyy'),
        revenue: m.revenue_won,
        won: m.deals_won,
        lost: m.deals_lost,
      }
    })
}
