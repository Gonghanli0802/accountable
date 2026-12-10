/**
 * Dates stay as `YYYY-MM-DD` strings and are parsed with date-fns' parseISO, which reads them as
 * local dates. `new Date("2026-12-03")` would read them as UTC, the day before for anyone west of Greenwich.
 */
import { addDays, differenceInMinutes, format, isValid, parseISO, startOfDay } from 'date-fns'
import * as clock from './clock'

/** Today's date on the team's clock. */
export function todayISO(now: Date = clock.now()): string {
  return format(now, 'yyyy-MM-dd')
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

/** "12 Dec 2026, 14:30". */
export function formatDateTime(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy, HH:mm')
}

/** "Thursday, 3 December 2026", under the dashboard's greeting. */
export function formatLongDate(now: Date = clock.now()): string {
  return format(now, 'EEEE, d MMMM yyyy')
}

/** True when date a is before date b. Both are `YYYY-MM-DD`, so they compare as text. */
export function isBefore(a: string, b: string): boolean {
  return a < b
}

/** "2 hours ago" for the last day, then "Yesterday", then the date. */
export function whenLabel(iso: string, now: Date = clock.now()): string {
  const then = parseISO(iso)
  const minutes = differenceInMinutes(now, then)
  if (minutes < 0) return formatDate(iso.slice(0, 10))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  const yesterday = addDays(startOfDay(now), -1)
  if (startOfDay(then).getTime() === yesterday.getTime()) return 'Yesterday'
  return formatDate(iso.slice(0, 10))
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/** The value for an `<input type="datetime-local">`: "2026-12-03T14:30". */
export function toDateTimeInput(date: Date = clock.now()): string {
  return format(date, "yyyy-MM-dd'T'HH:mm")
}

/** A stored date and time ("2026-12-03T14:30:00") as an input value. */
export function isoToDateTimeInput(iso: string): string {
  return iso.slice(0, 16)
}
