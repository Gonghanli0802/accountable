/**
 * "Now" on the team's clock (decision 18). The backend gives the team's time zone with the
 * signed-in person; without one, as with `npm run dev`, it's the computer's own clock.
 *
 * now() returns a Date whose local fields (getHours, date-fns' format) show the team's clock
 * time, so the rest of the app formats it as usual. Every "now" goes through here: none uses `new Date()`.
 */

let teamTimeZone: string | null = null

export function setTeamTimeZone(zone: string | null) {
  teamTimeZone = zone
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    })
    formatters.set(zone, formatter)
  }
  return formatter
}

/** The team's clock time at an instant (now, unless one is given). */
export function now(instant: Date = new Date()): Date {
  if (!teamTimeZone) return instant
  const parts = Object.fromEntries(
    formatterFor(teamTimeZone)
      .formatToParts(instant)
      .map((part) => [part.type, Number(part.value)]),
  )
  return new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    instant.getMilliseconds(),
  )
}
