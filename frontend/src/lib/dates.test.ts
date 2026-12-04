import { describe, expect, it } from 'vitest'
import { addDaysISO, formatDate, greeting, isBefore, todayISO, whenLabel } from './dates'

describe('formatDate', () => {
  it('writes "12 Dec 2026"', () => {
    expect(formatDate('2026-12-12')).toBe('12 Dec 2026')
  })
  it('never shows a YYYY-MM-DD date as the day before', () => {
    // Parsed with new Date(), this would be 31 Dec 2025 for anyone west of Greenwich.
    expect(formatDate('2026-01-01')).toBe('1 Jan 2026')
    expect(formatDate('2026-03-01')).toBe('1 Mar 2026')
  })
  it('gives nothing for no date', () => {
    expect(formatDate(null)).toBe('')
  })
})

describe('todayISO and isBefore', () => {
  it('takes today from local parts', () => {
    expect(todayISO(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03')
    expect(todayISO(new Date(2026, 11, 3, 0, 1))).toBe('2026-12-03')
  })
  it('compares dates', () => {
    expect(isBefore('2026-12-02', '2026-12-03')).toBe(true)
    expect(isBefore('2026-12-03', '2026-12-03')).toBe(false)
    expect(addDaysISO('2026-12-30', 3)).toBe('2027-01-02')
  })
})

describe('whenLabel', () => {
  const now = new Date(2026, 11, 3, 15, 0)
  it('counts minutes', () => {
    expect(whenLabel('2026-12-03T14:55:00', now)).toBe('5 minutes ago')
    expect(whenLabel('2026-12-03T14:59:00', now)).toBe('1 minute ago')
    expect(whenLabel('2026-12-03T15:00:00', now)).toBe('Just now')
  })
  it('counts hours for the last day', () => {
    expect(whenLabel('2026-12-03T13:00:00', now)).toBe('2 hours ago')
    expect(whenLabel('2026-12-02T16:00:00', now)).toBe('23 hours ago')
  })
  it('says yesterday', () => {
    expect(whenLabel('2026-12-02T09:00:00', now)).toBe('Yesterday')
  })
  it('gives the date when older', () => {
    expect(whenLabel('2026-11-30T09:00:00', now)).toBe('30 Nov 2026')
  })
})

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(greeting(9)).toBe('Good morning')
    expect(greeting(14)).toBe('Good afternoon')
    expect(greeting(19)).toBe('Good evening')
  })
})
