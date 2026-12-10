import { act, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Activity } from '../types'
import { ActivityForm } from './ActivityForm'
import { OUT_OF_DATE } from './serverErrors'

const call: Activity = {
  added_by: null,
  changed_by: null,
  id: 7,
  contact_id: 4,
  deal_id: 5,
  type: 'call',
  description: 'Called about pricing',
  occurred_at: '2026-12-01T14:30:00',
  follow_up_date: '2026-12-10',
  done: false,
  from_stage: null,
  to_stage: null,
  contact_name: 'Priya Shah',
  deal_name: 'Lakeside pilot',
  created_at: '2026-12-01T14:30:00',
  updated_at: '2026-12-01T14:30:00',
}

const stageChange: Activity = {
  ...call,
  id: 8,
  type: 'stage_change',
  description: 'Moved from Demo to Pilot & Results',
  follow_up_date: null,
  from_stage: 'demo',
  to_stage: 'pilot_results',
}

type Props = Partial<Parameters<typeof ActivityForm>[0]>

function renderForm(props: Props = {}) {
  const onOpenChange = vi.fn()
  const view = renderWithProviders(<ActivityForm open onOpenChange={onOpenChange} {...props} />)
  return { ...view, onOpenChange }
}

/** Enters a whole value at once, as pasting does: typing it key by key makes the tests slow. */
async function fill(user: UserEvent, input: HTMLElement, text: string) {
  await user.click(input)
  await user.paste(text)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 5, 10, 30))
})

afterEach(() => {
  // Sonner keeps its toasts between tests; a toast left over would show in the next one.
  act(() => {
    toast.dismiss()
  })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ActivityForm: logging', () => {
  it('logs a note on a deal, now, with no follow-up', async () => {
    const create = vi.fn(() => ({ ...call, id: 9 }))
    mockApi({ 'POST /activities': create })
    const { user, onOpenChange } = renderForm({ on: { dealId: 5 } })

    expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Note')
    expect(screen.getByLabelText('Date and time')).toHaveValue('2026-12-05T10:30')
    expect(screen.getByLabelText('Description')).toHaveFocus()
    await fill(user, screen.getByLabelText('Description'), 'Sent the pilot plan')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity logged')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith({
      type: 'note',
      description: 'Sent the pilot plan',
      occurred_at: '2026-12-05T10:30',
      follow_up_date: null,
      deal_id: 5,
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('logs a call on a contact, with a follow-up date', async () => {
    const create = vi.fn(() => ({ ...call, id: 9 }))
    mockApi({ 'POST /activities': create })
    const { user } = renderForm({ on: { contactId: 4 } })

    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(await screen.findByRole('option', { name: 'Call' }))
    await fill(user, screen.getByLabelText('Description'), 'Called about pricing')
    await user.type(screen.getByLabelText(/Follow-up date/), '2026-12-12')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity logged')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith({
      type: 'call',
      description: 'Called about pricing',
      occurred_at: '2026-12-05T10:30',
      follow_up_date: '2026-12-12',
      contact_id: 4,
    })
  })

  it('offers notes, calls and emails, but not stage changes', async () => {
    mockApi({})
    const { user } = renderForm({ on: { contactId: 4 } })

    await user.click(screen.getByRole('combobox', { name: 'Type' }))

    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(['Note', 'Call', 'Email'])
  })

  it('shows required fields under their fields, without saving', async () => {
    const create = vi.fn()
    mockApi({ 'POST /activities': create })
    const { user } = renderForm({ on: { contactId: 4 } })

    await user.clear(screen.getByLabelText('Date and time'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a description')).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toHaveAccessibleDescription('Enter a description')
    expect(screen.getByLabelText('Date and time')).toHaveAccessibleDescription(
      'Enter the date and time',
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('says to refresh when the deal it was logged on has gone', async () => {
    mockApi({
      'POST /activities': reply(422, { errors: { deal_id: 'This deal no longer exists' } }),
    })
    const { user, onOpenChange } = renderForm({ on: { dealId: 5 } })

    await fill(user, screen.getByLabelText('Description'), 'Sent the pilot plan')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(OUT_OF_DATE)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("says it couldn't save when the request fails", async () => {
    mockApi({ 'POST /activities': reply(500) })
    const { user } = renderForm({ on: { dealId: 5 } })

    await fill(user, screen.getByLabelText('Description'), 'Sent the pilot plan')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save. Check that Accountable is running and try again.",
    )
  })
})

describe('ActivityForm: editing', () => {
  it('edits an activity, starting from its own details, without moving it', async () => {
    const update = vi.fn(() => ({ ...call, type: 'email' }))
    mockApi({ 'PATCH /activities/7': update })
    const { user, onOpenChange } = renderForm({ activity: call, on: { dealId: 5 } })

    expect(screen.getByRole('dialog', { name: 'Edit activity' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Call')
    expect(screen.getByLabelText('Description')).toHaveValue('Called about pricing')
    expect(screen.getByLabelText('Date and time')).toHaveValue('2026-12-01T14:30')
    expect(screen.getByLabelText(/Follow-up date/)).toHaveValue('2026-12-10')
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(await screen.findByRole('option', { name: 'Email' }))
    await user.clear(screen.getByLabelText(/Follow-up date/))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith({
      type: 'email',
      description: 'Called about pricing',
      occurred_at: '2026-12-01T14:30',
      follow_up_date: null,
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("keeps a stage change's type, and doesn't send it", async () => {
    const update = vi.fn(() => stageChange)
    mockApi({ 'PATCH /activities/8': update })
    const { user } = renderForm({ activity: stageChange })

    const type = screen.getByRole('combobox', { name: 'Type' })
    expect(type).toHaveTextContent('Stage change')
    expect(type).toBeDisabled()
    await fill(user, screen.getByLabelText('Description'), ' after the demo')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith({
      description: 'Moved from Demo to Pilot & Results after the demo',
      occurred_at: '2026-12-01T14:30',
      follow_up_date: null,
    })
  })

  it("shows the server's field errors under the right field", async () => {
    mockApi({
      'PATCH /activities/7': reply(422, {
        errors: { description: 'Use 5,000 characters or fewer' },
      }),
    })
    const { user } = renderForm({ activity: call })

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Use 5,000 characters or fewer')).toBeVisible()
    expect(screen.getByLabelText('Description')).toHaveAccessibleDescription(
      'Use 5,000 characters or fewer',
    )
  })

  it('closes without saving on Cancel', async () => {
    const update = vi.fn()
    mockApi({ 'PATCH /activities/7': update })
    const { user, onOpenChange } = renderForm({ activity: call })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(update).not.toHaveBeenCalled()
  })
})
