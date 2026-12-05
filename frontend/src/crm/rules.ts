/** "Late", "overdue", follow-up groups and "set by hand", from the spec's Terms. */
import { addDaysISO } from '../lib/dates'
import { isOpen, usualProbability } from './stages'
import type { StageKey } from './types'

/** A late deal is in an open stage, with a close date before today. */
export function isLate(deal: { stage: StageKey; close_date: string }, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date < today
}

/** An overdue follow-up is not done, with a follow-up date before today. */
export function isOverdue(
  activity: { follow_up_date: string | null; done: boolean },
  today: string,
): boolean {
  return !activity.done && activity.follow_up_date !== null && activity.follow_up_date < today
}

export type FollowUpGroup = 'overdue' | 'today' | 'coming_up'

/** Where a follow-up shows on the dashboard, or null when it doesn't. */
export function followUpGroup(
  activity: { follow_up_date: string | null; done: boolean },
  today: string,
): FollowUpGroup | null {
  const due = activity.follow_up_date
  if (activity.done || due === null) return null
  if (due < today) return 'overdue'
  if (due === today) return 'today'
  if (due <= addDaysISO(today, 7)) return 'coming_up'
  return null
}

/** A probability is set by hand exactly when it differs from its stage's usual one. */
export function isSetByHand(deal: { stage: StageKey; probability: number }): boolean {
  return deal.probability !== usualProbability(deal.stage)
}
