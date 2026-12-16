import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { activitySchema, contactSchema, dealSchema, organizationSchema } from './schemas'

/** {field: message} for a failed check, like the backend's 422. */
function errors(schema: z.ZodType, values: unknown): Record<string, string> {
  const result = schema.safeParse(values)
  if (result.success) return {}
  const out: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const field = String(issue.path[0])
    out[field] ??= issue.message
  }
  return out
}

const org = { name: 'Lakeside', website: '', industry: '', notes: '' }
const contact = {
  name: 'Ana',
  email: 'ana@example.org',
  phone: '',
  job_title: '',
  organization_id: '1',
  status: 'lead',
}
const deal = {
  name: 'Pilot',
  organization_id: '1',
  contact_id: '2',
  stage: 'demo',
  value: '40000',
  probability: '20',
  close_date: '2026-12-31',
}
const activity = {
  type: 'call',
  description: 'Called',
  occurred_at: '2026-12-03T10:00',
  follow_up_date: '',
}

describe('organization form', () => {
  it('needs a name', () => {
    expect(errors(organizationSchema, { ...org, name: '  ' })).toEqual({ name: 'Enter a name' })
  })
  it('has the backend’s limits', () => {
    expect(errors(organizationSchema, { ...org, name: 'x'.repeat(201) })).toEqual({
      name: 'Use 200 characters or fewer',
    })
    expect(errors(organizationSchema, { ...org, industry: 'x'.repeat(101) })).toEqual({
      industry: 'Use 100 characters or fewer',
    })
    expect(errors(organizationSchema, { ...org, notes: 'x'.repeat(5001) })).toEqual({
      notes: 'Use 5,000 characters or fewer',
    })
    expect(errors(organizationSchema, { ...org, notes: 'x'.repeat(5000) })).toEqual({})
  })
  it('adds https:// to a website and refuses one that isn’t a web address', () => {
    expect(organizationSchema.parse({ ...org, website: 'lakeside.example' }).website).toBe(
      'https://lakeside.example',
    )
    expect(organizationSchema.parse({ ...org, website: '' }).website).toBeNull()
    expect(errors(organizationSchema, { ...org, website: 'not a site' })).toEqual({
      website: 'Enter a valid web address',
    })
  })
  it('counts the https:// it adds towards the 500 characters a website can have', () => {
    const name = (length: number) => `${'a'.repeat(length - '.example'.length)}.example`
    // 492 typed, and 500 with https://.
    expect(organizationSchema.parse({ ...org, website: name(492) }).website).toHaveLength(500)
    expect(errors(organizationSchema, { ...org, website: name(495) })).toEqual({
      website: 'Use 500 characters or fewer',
    })
  })
  it('refuses a website that can’t be read as an address', () => {
    expect(errors(organizationSchema, { ...org, website: 'https://lake[side.example' })).toEqual({
      website: 'Enter a valid web address',
    })
    expect(errors(organizationSchema, { ...org, website: 'lakeside.' })).toEqual({
      website: 'Enter a valid web address',
    })
  })
})

describe('contact form', () => {
  it('needs a name, an email address and an organization', () => {
    expect(errors(contactSchema, { ...contact, name: '', email: '', organization_id: '' })).toEqual(
      {
        name: 'Enter a name',
        email: 'Enter an email address',
        organization_id: 'Choose an organization',
      },
    )
  })
  it('accepts the addresses the backend accepts', () => {
    for (const email of ['josé@example.com', 'a!b@example.com', 'user@例え.jp']) {
      expect(errors(contactSchema, { ...contact, email })).toEqual({})
    }
  })
  it('refuses a bad email address', () => {
    for (const email of ['ana', 'ana@', '@example.org', 'ana example@example.org']) {
      expect(errors(contactSchema, { ...contact, email })).toEqual({
        email: 'Enter a valid email address',
      })
    }
  })
  it('has the backend’s limits', () => {
    expect(errors(contactSchema, { ...contact, phone: '1'.repeat(51) })).toEqual({
      phone: 'Use 50 characters or fewer',
    })
    expect(errors(contactSchema, { ...contact, job_title: 'x'.repeat(101) })).toEqual({
      job_title: 'Use 100 characters or fewer',
    })
  })
  it('gives the request body', () => {
    expect(contactSchema.parse(contact)).toEqual({
      name: 'Ana',
      email: 'ana@example.org',
      phone: null,
      job_title: null,
      organization_id: 1,
      status: 'lead',
    })
  })
})

describe('deal form', () => {
  it('needs a name, an organization, a main contact, a value and a close date', () => {
    expect(
      errors(dealSchema, {
        ...deal,
        name: '',
        organization_id: '',
        contact_id: '',
        value: '',
        close_date: '',
      }),
    ).toEqual({
      name: 'Enter a name',
      organization_id: 'Choose an organization',
      contact_id: 'Choose a main contact',
      value: 'Enter a value',
      close_date: 'Choose a close date',
    })
  })
  it('keeps the value between $0 and $100,000,000, in whole dollars', () => {
    expect(errors(dealSchema, { ...deal, value: '-1' })).toEqual({
      value: 'Enter a value from $0 to $100,000,000 USD',
    })
    expect(errors(dealSchema, { ...deal, value: '100000001' })).toEqual({
      value: 'Enter a value from $0 to $100,000,000 USD',
    })
    expect(errors(dealSchema, { ...deal, value: '10.5' })).toEqual({
      value: 'Enter a whole number of dollars',
    })
    expect(dealSchema.parse({ ...deal, value: '100,000,000' }).value).toBe(100_000_000)
    expect(dealSchema.parse({ ...deal, value: '0' }).value).toBe(0)
  })
  it('keeps the probability between 0 and 100', () => {
    expect(errors(dealSchema, { ...deal, probability: '101' })).toEqual({
      probability: 'Enter a probability from 0 to 100',
    })
    expect(errors(dealSchema, { ...deal, probability: '-1' })).toEqual({
      probability: 'Enter a probability from 0 to 100',
    })
    expect(dealSchema.parse({ ...deal, probability: '' }).probability).toBeNull()
  })
  it('gives the request body', () => {
    expect(dealSchema.parse(deal)).toEqual({
      name: 'Pilot',
      organization_id: 1,
      contact_id: 2,
      stage: 'demo',
      value: 40000,
      probability: 20,
      close_date: '2026-12-31',
    })
  })
})

describe('activity form', () => {
  it('needs a type, a description and a date and time', () => {
    expect(
      errors(activitySchema, { ...activity, type: '', description: ' ', occurred_at: '' }),
    ).toEqual({
      type: 'Choose a type',
      description: 'Enter a description',
      occurred_at: 'Enter the date and time',
    })
  })
  it('has the backend’s limit on the description', () => {
    expect(errors(activitySchema, { ...activity, description: 'x'.repeat(5001) })).toEqual({
      description: 'Use 5,000 characters or fewer',
    })
  })
  it('leaves the follow-up date out when empty', () => {
    expect(activitySchema.parse(activity).follow_up_date).toBeNull()
    expect(activitySchema.parse({ ...activity, follow_up_date: '2026-12-10' }).follow_up_date).toBe(
      '2026-12-10',
    )
  })
})
