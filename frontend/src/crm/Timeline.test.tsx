import { act, screen, within } from '@testing-library/react'
import { toast } from 'sonner'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApi, reply, type Routes } from '../test/api'
import { renderWithProviders } from '../test/render'
import { Timeline } from './Timeline'
import type { Activity } from './types'

const stamps = { created_at: '2026-12-01T09:00:00', updated_at: '2026-12-01T09:00:00' }

function activity(fields: Partial<Activity> & Pick<Activity, 'id' | 'description'>): Activity {
  return {
    added_by: null,
    changed_by: null,
    contact_id: 4,
    deal_id: 5,
    type: 'note',
    occurred_at: '2026-12-01T09:00:00',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    contact_name: 'Priya Shah',
    deal_name: 'Lakeside pilot',
    ...stamps,
    ...fields,
  }
}

const call = activity({
  id: 3,
  type: 'call',
  description: 'Called about pricing',
  occurred_at: '2026-12-04T14:30:00',
  follow_up_date: '2026-12-10',
})
const moved = activity({
  id: 2,
  type: 'stage_change',
  description: 'Moved from Demo to Pilot & Results',
  occurred_at: '2026-12-03T11:00:00',
  from_stage: 'demo',
  to_stage: 'pilot_results',
})
const email = activity({
  id: 1,
  type: 'email',
  description: 'Sent the proposal',
  occurred_at: '2026-12-01T09:15:00',
  follow_up_date: '2026-12-02',
  done: true,
})

const DEAL_TIMELINE = 'GET /activities?deal_id=5'

function renderTimeline(routes: Routes, props: Partial<Parameters<typeof Timeline>[0]> = {}) {
  const fetchMock = mockApi(routes)
  const view = renderWithProviders(<Timeline on={{ dealId: 5 }} {...props} />)
  return { ...view, fetchMock }
}

const entries = () => within(screen.getByRole('list')).getAllByRole('listitem')

function entry(description: string) {
  const found = entries().find((item) => within(item).queryByText(description))
  if (!found) throw new Error(`No timeline entry for "${description}"`)
  return within(found)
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

describe('Timeline', () => {
  it('lists the activities newest first, with their type and when', async () => {
    renderTimeline({ [DEAL_TIMELINE]: [call, moved, email] })

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(await screen.findByText('Called about pricing')).toBeInTheDocument()
    expect(entries().map((item) => item.textContent)).toEqual([
      expect.stringContaining('Called about pricing'),
      expect.stringContaining('Moved from Demo to Pilot & Results'),
      expect.stringContaining('Sent the proposal'),
    ])
    expect(entry('Called about pricing').getByText(/Call ·/)).toHaveTextContent(
      'Call · 4 Dec 2026, 14:30',
    )
    expect(entry('Moved from Demo to Pilot & Results').getByText(/Stage change ·/)).toBeVisible()
  })

  it('ends each line with who added it, or "Sample data"', async () => {
    renderTimeline({ [DEAL_TIMELINE]: [{ ...call, added_by: 'Nina Hart' }, moved] })

    await screen.findByText('Called about pricing')
    expect(entry('Called about pricing').getByText(/Call ·/)).toHaveTextContent(
      /Call · 4 Dec 2026, 14:30NHNina Hart$/,
    )
    expect(
      entry('Moved from Demo to Pilot & Results').getByText(/Stage change ·/),
    ).toHaveTextContent(/Sample data$/)
  })

  it('says when there is no activity yet', async () => {
    renderTimeline({ [DEAL_TIMELINE]: [] })

    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
  })

  it("says when the timeline couldn't load", async () => {
    renderTimeline({ [DEAL_TIMELINE]: reply(500) })

    expect(await screen.findByText("Couldn't load the timeline.")).toBeInTheDocument()
  })

  it("links to each activity's deal in a contact's timeline", async () => {
    const onContact = activity({
      id: 9,
      description: 'Quick hello',
      deal_id: null,
      deal_name: null,
    })
    renderTimeline(
      { 'GET /activities?contact_id=4': [call, onContact] },
      { on: { contactId: 4 }, showDeals: true },
    )

    await screen.findByText('Called about pricing')
    expect(
      entry('Called about pricing').getByRole('link', { name: 'Lakeside pilot' }),
    ).toHaveAttribute('href', '/deals/5')
    expect(entry('Quick hello').queryByRole('link')).not.toBeInTheDocument()
  })

  it("doesn't link to deals in a deal's own timeline", async () => {
    renderTimeline({ [DEAL_TIMELINE]: [call] })

    await screen.findByText('Called about pricing')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('gives stage changes edit but no delete', async () => {
    renderTimeline({ [DEAL_TIMELINE]: [call, moved] })

    await screen.findByText('Called about pricing')
    const stageChange = entry('Moved from Demo to Pilot & Results')
    expect(stageChange.getByRole('button', { name: 'Edit activity' })).toBeInTheDocument()
    expect(stageChange.queryByRole('button', { name: 'Delete activity' })).not.toBeInTheDocument()
    const other = entry('Called about pricing')
    expect(other.getByRole('button', { name: 'Edit activity' })).toBeInTheDocument()
    expect(other.getByRole('button', { name: 'Delete activity' })).toBeInTheDocument()
  })

  it('logs an activity on its deal', async () => {
    const create = vi.fn(() => activity({ id: 10, description: 'Booked the pilot kickoff' }))
    const { user } = renderTimeline({ [DEAL_TIMELINE]: [], 'POST /activities': create })

    await screen.findByText('No activity yet')
    await user.click(screen.getByRole('button', { name: 'Log activity' }))
    const dialog = screen.getByRole('dialog', { name: 'Log activity' })
    await fill(user, within(dialog).getByLabelText('Description'), 'Booked the pilot kickoff')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity logged')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Booked the pilot kickoff', deal_id: 5 }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('edits an activity', async () => {
    const update = vi.fn(() => ({ ...call, description: 'Called about the pilot price' }))
    const { user } = renderTimeline({ [DEAL_TIMELINE]: [call], 'PATCH /activities/3': update })

    await screen.findByText('Called about pricing')
    await user.click(entry('Called about pricing').getByRole('button', { name: 'Edit activity' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit activity' })
    const description = within(dialog).getByLabelText('Description')
    expect(description).toHaveValue('Called about pricing')
    await user.clear(description)
    await fill(user, description, 'Called about the pilot price')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'call', description: 'Called about the pilot price' }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('deletes an activity after asking', async () => {
    const remove = vi.fn(() => ({}))
    const { user } = renderTimeline({ [DEAL_TIMELINE]: [call], 'DELETE /activities/3': remove })

    await screen.findByText('Called about pricing')
    await user.click(entry('Called about pricing').getByRole('button', { name: 'Delete activity' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete activity' })
    expect(within(dialog).getByText('Delete the activity "Called about pricing"?')).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Delete activity' }))

    expect(await screen.findByText('Activity deleted')).toBeInTheDocument()
    expect(remove).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes the delete question on Cancel, deleting nothing', async () => {
    const remove = vi.fn(() => ({}))
    const { user } = renderTimeline({ [DEAL_TIMELINE]: [call], 'DELETE /activities/3': remove })

    await screen.findByText('Called about pricing')
    await user.click(entry('Called about pricing').getByRole('button', { name: 'Delete activity' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(remove).not.toHaveBeenCalled()
  })
})

describe('Timeline: follow-ups', () => {
  it("shows a follow-up's date, and marks it done", async () => {
    const markDone = vi.fn(() => ({ ...call, done: true }))
    const { user } = renderTimeline({ [DEAL_TIMELINE]: [call], 'PATCH /activities/3': markDone })

    await screen.findByText('Called about pricing')
    const followUp = entry('Called about pricing')
    expect(followUp.getByText(/Follow up/)).toHaveTextContent('Follow up 10 Dec 2026')
    const checkbox = followUp.getByRole('checkbox', { name: 'Mark follow-up done' })
    expect(checkbox).not.toBeChecked()
    await user.click(checkbox)

    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument()
    expect(markDone).toHaveBeenCalledWith({ done: true })
  })

  it('marks a done follow-up not done again', async () => {
    const markNotDone = vi.fn(() => ({ ...email, done: false }))
    const { user } = renderTimeline({
      [DEAL_TIMELINE]: [email],
      'PATCH /activities/1': markNotDone,
    })

    await screen.findByText('Sent the proposal')
    const followUp = entry('Sent the proposal')
    expect(followUp.getByText(/Follow up/)).toHaveTextContent('Follow up 2 Dec 2026 · Done')
    const checkbox = followUp.getByRole('checkbox', { name: 'Mark follow-up not done' })
    expect(checkbox).toBeChecked()
    await user.click(checkbox)

    expect(await screen.findByText('Follow-up marked not done')).toBeInTheDocument()
    expect(markNotDone).toHaveBeenCalledWith({ done: false })
  })

  it('says when a follow-up is overdue', async () => {
    const overdue = { ...call, follow_up_date: '2026-12-04' }
    renderTimeline({ [DEAL_TIMELINE]: [overdue] })

    await screen.findByText('Called about pricing')
    expect(entry('Called about pricing').getByText(/Follow up/)).toHaveTextContent(
      'Follow up 4 Dec 2026 · Overdue',
    )
  })

  it("shows no follow-up for an activity that hasn't one", async () => {
    renderTimeline({ [DEAL_TIMELINE]: [moved] })

    await screen.findByText('Moved from Demo to Pilot & Results')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it("says when it couldn't mark a follow-up done", async () => {
    const { user } = renderTimeline({ [DEAL_TIMELINE]: [call], 'PATCH /activities/3': reply(500) })

    await screen.findByText('Called about pricing')
    await user.click(entry('Called about pricing').getByRole('checkbox'))

    expect(
      await screen.findByText("Couldn't save. Check that Accountable is running and try again."),
    ).toBeInTheDocument()
  })
})
