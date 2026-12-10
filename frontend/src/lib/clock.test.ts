import { afterEach, describe, expect, it, vi } from 'vitest'
import { now, setTeamTimeZone } from './clock'

afterEach(() => {
  vi.useRealTimers()
})

/** A Date's local fields, which is how the app reads the team's clock time. */
const fields = (date: Date) => [
  date.getFullYear(),
  date.getMonth() + 1,
  date.getDate(),
  date.getHours(),
  date.getMinutes(),
]

describe("the team's clock", () => {
  it("is 23:30 in Toronto when it's already the next day in UTC", () => {
    setTeamTimeZone('America/Toronto')
    expect(fields(now(new Date('2026-12-11T04:30:00Z')))).toEqual([2026, 12, 10, 23, 30])
  })

  it('follows daylight saving time', () => {
    setTeamTimeZone('America/Toronto')
    // Summer: four hours behind UTC, not five.
    expect(fields(now(new Date('2026-07-01T03:30:00Z')))).toEqual([2026, 6, 30, 23, 30])
  })

  it('gives the current time when no instant is given', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-11T04:30:00Z'))
    setTeamTimeZone('Asia/Tokyo')
    expect(fields(now())).toEqual([2026, 12, 11, 13, 30])
  })

  it("is the computer's own clock with no team time zone", () => {
    setTeamTimeZone(null)
    const instant = new Date('2026-12-11T04:30:00Z')
    expect(now(instant)).toBe(instant)
  })
})
