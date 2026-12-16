/**
 * Dates stay as `YYYY-MM-DD` strings and are parsed with date-fns' parseISO, which reads them as
 * local dates. `new Date("2026-12-03")` would read them as UTC, the day before for anyone west of Greenwich.
 * Times are clock times on the team's clock, as text (see `clock.ts`), and are read from that text.
 */
import { addDays, format, isValid, parseISO } from 'date-fns'
import * as clock from './clock'

/** Today's date on the team's clock. */
export function todayISO(now: string = clock.now()): string {
  return now.slice(0, 10)
}

/** The hour of a clock time, 0 to 23. */
export function hourOf(clockTime: string): number {
  return Number(clockTime.slice(11, 13))
}

export function addDaysISO(iso: string, days: number): string {
  return format(addDays(parseISO(iso), days), 'yyyy-MM-dd')
}

/** "12 Dec 2026". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = parseISO(iso)
  return isValid(date) ? format(date, 'd MMM yyyy') : ''
}

/** "12 Dec", for cards and follow-ups. */
export function formatShortDate(iso: string): string {
  return format(parseISO(iso), 'd MMM')
}

/** "12 Dec 2026, 14:30", for a clock time. */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso.slice(0, 10))}, ${iso.slice(11, 16)}`
}

/** "Thursday, 3 December 2026", under the dashboard's greeting. */
export function formatLongDate(today: string = todayISO()): string {
  return format(parseISO(today), 'EEEE, d MMMM yyyy')
}

/** True when date a is before date b. Both are `YYYY-MM-DD`, so they compare as text. */
export function isBefore(a: string, b: string): boolean {
  return a < b
}

/** "2 hours ago" for the last day, then "Yesterday", then the date. Both are clock times. */
export function whenLabel(iso: string, now: string = clock.now()): string {
  // Real time between them, so a change to or from daylight saving time doesn't add or lose an hour.
  const minutes = Math.trunc((clock.instantOf(now) - clock.instantOf(iso)) / 60_000)
  const day = iso.slice(0, 10)
  if (minutes < 0) return formatDate(day)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  if (day === addDaysISO(todayISO(now), -1)) return 'Yesterday'
  return formatDate(day)
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/** The value for an `<input type="datetime-local">`: "2026-12-03T14:30". */
export function toDateTimeInput(now: string = clock.now()): string {
  return now.slice(0, 16)
}

/** A stored date and time ("2026-12-03T14:30:00") as an input value. */
export function isoToDateTimeInput(iso: string): string {
  return iso.slice(0, 16)
}
