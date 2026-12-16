/**
 * The four forms' checks, with the same limits and messages as the backend (backend/accountable/crm/schemas.py).
 * Form values are the strings the inputs hold; each schema turns them into the request's body.
 */
import { z } from 'zod'
import { STAGE_KEYS } from './stages'
import type { StageKey } from './types'

export const MAX_VALUE = 100_000_000

const tooLong = (limit: number) => `Use ${limit.toLocaleString('en-US')} characters or fewer`

const requiredText = (limit: number, message: string) =>
  z.string().trim().min(1, message).max(limit, tooLong(limit))

const optionalText = (limit: number) =>
  z
    .string()
    .trim()
    .max(limit, tooLong(limit))
    .transform((value) => value || null)

const link = (message: string) =>
  z
    .string()
    .min(1, message)
    .transform((value) => Number(value))

/** A web address: `https://` is added when it's left out, and the host needs a dot. */
export function cleanWebsite(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

function looksLikeWebAddress(value: string): boolean {
  const cleaned = cleanWebsite(value)
  if (cleaned === null) return true
  if (/\s/.test(cleaned)) return false
  try {
    const host = new URL(cleaned).hostname
    return host.includes('.') && !host.startsWith('.') && !host.endsWith('.')
  } catch {
    return false
  }
}

export const organizationSchema = z.object({
  name: requiredText(200, 'Enter a name'),
  website: z
    .string()
    .trim()
    .max(500, tooLong(500))
    .refine(looksLikeWebAddress, 'Enter a valid web address')
    .transform(cleanWebsite)
    // The added `https://` counts too: the database keeps 500 characters at most.
    .refine((website) => (website ?? '').length <= 500, tooLong(500)),
  industry: optionalText(100),
  notes: optionalText(5000),
})

export const contactSchema = z.object({
  name: requiredText(200, 'Enter a name'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter an email address')
    .max(320, tooLong(320))
    .pipe(z.email({ pattern: z.regexes.unicodeEmail, error: 'Enter a valid email address' })),
  phone: optionalText(50),
  job_title: optionalText(100),
  organization_id: link('Choose an organization'),
  status: z.enum(['lead', 'qualified', 'customer'], 'Choose a status'),
})

const wholeNumber = /^-?\d+$/

export const dealSchema = z.object({
  name: requiredText(200, 'Enter a name'),
  organization_id: link('Choose an organization'),
  contact_id: link('Choose a main contact'),
  stage: z.enum(STAGE_KEYS as [StageKey, ...StageKey[]], 'Choose a stage'),
  value: z
    .string()
    .trim()
    .min(1, 'Enter a value')
    .transform((value) => value.replace(/,/g, ''))
    .refine((value) => wholeNumber.test(value), 'Enter a whole number of dollars')
    .transform(Number)
    .refine(
      (value) => value >= 0 && value <= MAX_VALUE,
      'Enter a value from $0 to $100,000,000 USD',
    ),
  probability: z
    .string()
    .trim()
    .refine((value) => value === '' || wholeNumber.test(value), 'Enter a whole percent')
    .transform((value) => (value === '' ? null : Number(value)))
    .refine(
      (value) => value === null || (value >= 0 && value <= 100),
      'Enter a probability from 0 to 100',
    ),
  close_date: z.string().min(1, 'Choose a close date'),
})

export const activitySchema = z.object({
  type: z.enum(['note', 'call', 'email', 'stage_change'], 'Choose a type'),
  description: requiredText(5000, 'Enter a description'),
  occurred_at: z.string().min(1, 'Enter the date and time'),
  follow_up_date: z.string().transform((value) => value || null),
})

export type OrganizationValues = z.input<typeof organizationSchema>
export type ContactValues = z.input<typeof contactSchema>
export type DealValues = z.input<typeof dealSchema>
export type ActivityValues = z.input<typeof activitySchema>
