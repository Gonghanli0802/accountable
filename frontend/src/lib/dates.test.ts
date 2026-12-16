import { afterEach, describe, expect, it, vi } from 'vitest'
import { setTeamTimeZone } from './clock'
import {
  addDaysISO,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatShortDate,
  greeting,
  hourOf,
  isBefore,
  isoToDateTimeInput,
  toDateTimeInput,
  todayISO,
  whenLabel,
} from './dates'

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
  it('gives nothing for a date it can’t read', () => {
    expect(formatDate('not a date')).toBe('')
  })
})

describe('other formats', () => {
  it('writes a short date for cards', () => {
    expect(formatShortDate('2026-12-12')).toBe('12 Dec')
  })
  it('writes a date with its time', () => {
    expect(formatDateTime('2026-12-03T14:30:00')).toBe('3 Dec 2026, 14:30')
  })
  it('writes the long date under the greeting', () => {
    expect(formatLongDate('2026-12-03')).toBe('Thursday, 3 December 2026')
  })
  it('fills a date and time input', () => {
    expect(toDateTimeInput('2026-12-03T14:30:00')).toBe('2026-12-03T14:30')
    expect(isoToDateTimeInput('2026-12-03T14:30:00')).toBe('2026-12-03T14:30')
  })
  it('uses the computer’s clock when given no time', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(formatLongDate()).toMatch(/^\w+day, \d{1,2} \w+ \d{4}$/)
    expect(toDateTimeInput()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
})

describe('todayISO and isBefore', () => {
  it('takes today, and the hour, from a clock time', () => {
    expect(todayISO('2026-12-03T23:59:00')).toBe('2026-12-03')
    expect(todayISO('2026-12-03T00:01:00')).toBe('2026-12-03')
    expect(hourOf('2026-12-03T09:05:00')).toBe(9)
    expect(hourOf('2026-12-03T23:59:00')).toBe(23)
  })
  it('compares dates', () => {
    expect(isBefore('2026-12-02', '2026-12-03')).toBe(true)
    expect(isBefore('2026-12-03', '2026-12-03')).toBe(false)
    expect(addDaysISO('2026-12-30', 3)).toBe('2027-01-02')
  })
})

describe('whenLabel', () => {
  const now = '2026-12-03T15:00:00'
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
  it('gives the date for a time still to come', () => {
    expect(whenLabel('2026-12-04T09:00:00', now)).toBe('4 Dec 2026')
  })
  it('says 1 hour ago', () => {
    expect(whenLabel('2026-12-03T13:30:00', now)).toBe('1 hour ago')
  })
  it('compares with the current time when given none', () => {
    expect(whenLabel('2020-01-01T09:00:00')).toBe('1 Jan 2020')
  })
})

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(greeting(9)).toBe('Good morning')
    expect(greeting(14)).toBe('Good afternoon')
    expect(greeting(19)).toBe('Good evening')
  })
})

describe("the team's clock", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it("gives today, the long date, the time and how long ago on the team's clock by default", () => {
    vi.useFakeTimers()
    // 04:30 on 11 Dec in UTC is 23:30 on 10 Dec in Toronto.
    vi.setSystemTime(new Date('2026-12-11T04:30:00Z'))
    setTeamTimeZone('America/Toronto')

    expect(todayISO()).toBe('2026-12-10')
    expect(formatLongDate()).toBe('Thursday, 10 December 2026')
    expect(toDateTimeInput()).toBe('2026-12-10T23:30')
    expect(whenLabel('2026-12-10T21:30:00')).toBe('2 hours ago')
  })

  it("isn't moved by the browser's own change to summer time", () => {
    // 06:30 UTC on 29 March 2026 is 02:30 in Toronto, an hour that doesn't exist in Berlin that night.
    vi.stubEnv('TZ', 'Europe/Berlin')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-29T06:30:00Z'))
    setTeamTimeZone('America/Toronto')

    expect(toDateTimeInput()).toBe('2026-03-29T02:30')
    expect(formatDateTime('2026-03-29T02:30:00')).toBe('29 Mar 2026, 02:30')
    expect(whenLabel('2026-03-29T01:30:00')).toBe('1 hour ago')
  })

  it("counts real time across the team's own change to summer time", () => {
    setTeamTimeZone('America/Toronto')
    // Toronto's clocks went from 02:00 to 03:00 on 8 March 2026: an hour passed, not two.
    expect(whenLabel('2026-03-08T01:30:00', '2026-03-08T03:30:00')).toBe('1 hour ago')
  })
})
