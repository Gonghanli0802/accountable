import { afterEach, describe, expect, it, vi } from 'vitest'
import { instantOf, now, setTeamTimeZone } from './clock'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe("the team's clock", () => {
  it("is 23:30 in Toronto when it's already the next day in UTC", () => {
    setTeamTimeZone('America/Toronto')
    expect(now(Date.parse('2026-12-11T04:30:00Z'))).toBe('2026-12-10T23:30:00')
  })

  it('follows daylight saving time', () => {
    setTeamTimeZone('America/Toronto')
    // Summer: four hours behind UTC, not five.
    expect(now(Date.parse('2026-07-01T03:30:00Z'))).toBe('2026-06-30T23:30:00')
  })

  it('gives the current time when no instant is given', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-11T04:30:00Z'))
    setTeamTimeZone('Asia/Tokyo')
    expect(now()).toBe('2026-12-11T13:30:00')
  })

  it("is the computer's own clock with no team time zone", () => {
    vi.stubEnv('TZ', 'Asia/Tokyo')
    setTeamTimeZone(null)
    expect(now(Date.parse('2026-12-11T04:30:00Z'))).toBe('2026-12-11T13:30:00')
  })

  it("isn't moved by a change to summer time in the browser's own time zone", () => {
    // 02:30 doesn't exist in Berlin that night: its clocks jumped from 02:00 to 03:00.
    vi.stubEnv('TZ', 'Europe/Berlin')
    setTeamTimeZone('America/Toronto')
    expect(now(Date.parse('2026-03-29T06:30:00Z'))).toBe('2026-03-29T02:30:00')
  })
})

describe('the instant a clock time names', () => {
  it("reads it on the team's clock, in winter and in summer", () => {
    setTeamTimeZone('America/Toronto')
    expect(instantOf('2026-12-10T23:30:00')).toBe(Date.parse('2026-12-11T04:30:00Z'))
    expect(instantOf('2026-06-30T23:30:00')).toBe(Date.parse('2026-07-01T03:30:00Z'))
  })

  it('settles on the right side of a change to or from summer time', () => {
    setTeamTimeZone('America/Toronto')
    expect(instantOf('2026-03-08T01:30:00')).toBe(Date.parse('2026-03-08T06:30:00Z'))
    expect(instantOf('2026-03-08T03:30:00')).toBe(Date.parse('2026-03-08T07:30:00Z'))
  })

  it('reads a time without seconds, or with more than milliseconds', () => {
    setTeamTimeZone('UTC')
    expect(instantOf('2026-12-10T23:30')).toBe(Date.parse('2026-12-10T23:30:00Z'))
    expect(instantOf('2026-12-10T23:30:00.123456')).toBe(Date.parse('2026-12-10T23:30:00Z'))
  })

  it("reads it on the computer's own clock with no team time zone", () => {
    vi.stubEnv('TZ', 'Asia/Tokyo')
    setTeamTimeZone(null)
    expect(instantOf('2026-12-11T13:30:00')).toBe(Date.parse('2026-12-11T04:30:00Z'))
  })
})
