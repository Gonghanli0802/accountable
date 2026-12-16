/**
 * "Now" on the team's clock (decision 18). The backend gives the team's time zone with the
 * signed-in person; without one, as with `npm run dev`, it's the computer's own clock.
 *
 * A clock time is text, "2026-12-03T14:30:00", the way the backend sends and stores times. It never
 * goes through a Date in the browser's own time zone, whose change to or from daylight saving time
 * could move it by an hour. Every "now" goes through here: none uses `new Date()`.
 */

let teamTimeZone: string | null = null

export function setTeamTimeZone(zone: string | null) {
  teamTimeZone = zone
}

const formatters = new Map<string | null, Intl.DateTimeFormat>()

/** The fields of a clock time in the zone (the computer's own with none), each written in full. */
function formatterFor(zone: string | null): Intl.DateTimeFormat {
  let formatter = formatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone ?? undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
    formatters.set(zone, formatter)
  }
  return formatter
}

/** The team's clock time at an instant (now, unless one is given), such as "2026-12-03T14:30:00". */
export function now(instant: number = Date.now()): string {
  const part = Object.fromEntries(
    formatterFor(teamTimeZone)
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  )
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}:${part.second}`
}

/** The instant a clock time on the team's clock names, so time between two is real time. */
export function instantOf(clockTime: string): number {
  const readAsUtc = Date.parse(`${clockTime.slice(0, 19)}Z`)
  // How far the team's clock is from UTC: first at the clock time read as UTC, then again at the
  // instant that gives, which settles it on either side of a change to or from daylight saving.
  const offsetAt = (instant: number) => Date.parse(`${now(instant)}Z`) - instant
  return readAsUtc - offsetAt(readAsUtc - offsetAt(readAsUtc))
}
