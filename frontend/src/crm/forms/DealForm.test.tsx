import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { mockApi, reply, type Routes } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Contact, Deal, OrganizationListItem, StageKey } from '../types'
import { DealForm } from './DealForm'

const TODAY = '2026-12-05'
const stamps = { created_at: '2026-11-01T09:00:00', updated_at: '2026-11-01T09:00:00' }

function organization(id: number, name: string): OrganizationListItem {
  return {
    id,
    name,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_pipeline: 0,
    ...stamps,
  }
}

function contact(id: number, name: string, organizationId: number | null): Contact {
  const organizationName = organizations.find((o) => o.id === organizationId)?.name ?? null
  return {
    id,
    name,
    organization_id: organizationId,
    organization_name: organizationName,
    email: `${name.split(' ')[0].toLowerCase()}@example.com`,
    phone: null,
    job_title: null,
    status: 'lead',
    ...stamps,
  }
}

const organizations = [
  organization(1, 'Lakeside Cardiac'),
  organization(2, 'Northwind Health'),
  organization(3, 'Quiet Clinic'),
]

const contacts = [
  contact(11, 'Priya Shah', 1),
  contact(12, 'Omar Diaz', 1),
  contact(21, 'Sam Lee', 2),
  contact(31, 'Nobody Here', null),
]

const pilot: Deal = {
  added_by: null,
  changed_by: null,
  id: 5,
  organization_id: 1,
  contact_id: 11,
  name: 'Lakeside pilot',
  stage: 'demo',
  value: 48000,
  probability: 25,
  close_date: '2027-01-15',
  position: 0,
  lost_at_stage: null,
  organization_name: 'Lakeside Cardiac',
  contact_name: 'Priya Shah',
  contact_organization_id: 1,
  contact_organization_name: 'Lakeside Cardiac',
  ...stamps,
}

function withLists(routes: Routes = {}) {
  return mockApi({ 'GET /organizations': organizations, 'GET /contacts': contacts, ...routes })
}

function renderForm(props: { deal?: Deal; stage?: StageKey; organizationId?: number } = {}) {
  const onOpenChange = vi.fn()
  const onSaved = vi.fn()
  const view = renderWithProviders(
    <DealForm open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />,
  )
  return { ...view, onOpenChange, onSaved }
}

const field = (name: string) => screen.getByRole('combobox', { name })

async function choose(user: UserEvent, name: string, option: string) {
  await user.click(field(name))
  await user.click(await screen.findByRole('option', { name: option }))
}

async function optionsOf(user: UserEvent, name: string) {
  await user.click(field(name))
  const options = within(await screen.findByRole('listbox')).getAllByRole('option')
  const names = options.map((option) => option.textContent)
  await user.keyboard('{Escape}')
  return names
}

/** Waits for the organization and contact lists, which the selects show once loaded. */
async function loaded() {
  await waitFor(() => {
    expect(field('Organization')).not.toHaveTextContent('Loading…')
    expect(field('Organization')).toHaveTextContent(/\S/)
  })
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

describe('DealForm: adding', () => {
  it('adds a deal at Intro Call with its usual probability', async () => {
    const create = vi.fn(() => ({ ...pilot, id: 9 }))
    withLists({ 'POST /deals': create })
    const { user, onOpenChange, onSaved } = renderForm()
    await loaded()

    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
    expect(field('Stage')).toHaveTextContent('Intro Call')
    expect(screen.getByLabelText('Probability of close (%)')).toHaveValue('5')
    expect(screen.getByLabelText('Close date')).toHaveValue('')
    await fill(user, screen.getByLabelText('Name'), 'Northwind rollout')
    await choose(user, 'Organization', 'Northwind Health')
    await choose(user, 'Main contact', 'Sam Lee')
    await fill(user, screen.getByLabelText('Value (USD)'), '48,000')
    await user.type(screen.getByLabelText('Close date'), '2027-02-01')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Deal added')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith({
      name: 'Northwind rollout',
      organization_id: 2,
      contact_id: 21,
      stage: 'intro_call',
      value: 48000,
      probability: 5,
      close_date: '2027-02-01',
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }))
  })

  it('starts in the stage and organization it was added from', async () => {
    withLists()
    renderForm({ stage: 'pilot_results', organizationId: 3 })
    await loaded()

    expect(field('Stage')).toHaveTextContent('Pilot & Results')
    expect(field('Organization')).toHaveTextContent('Quiet Clinic')
    expect(screen.getByLabelText('Probability of close (%)')).toHaveValue('60')
  })

  it('closes a deal added straight to Won today', async () => {
    withLists()
    renderForm({ stage: 'won' })
    await loaded()

    expect(screen.getByLabelText('Probability of close (%)')).toHaveValue('100')
    expect(screen.getByLabelText('Close date')).toHaveValue(TODAY)
  })

  it('says the lists are loading until they arrive', async () => {
    withLists()
    renderForm()

    expect(field('Organization')).toHaveTextContent('Loading…')
    await loaded()
    expect(field('Organization')).toHaveTextContent('Choose an organization')
  })

  it('shows required fields under their fields, without saving', async () => {
    const create = vi.fn()
    withLists({ 'POST /deals': create })
    const { user } = renderForm()
    await loaded()

    await user.clear(screen.getByLabelText('Probability of close (%)'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(field('Organization')).toHaveAccessibleDescription('Choose an organization')
    expect(field('Main contact')).toHaveAccessibleDescription('Choose a main contact')
    expect(screen.getByLabelText('Value (USD)')).toHaveAccessibleDescription('Enter a value')
    expect(screen.getByLabelText('Close date')).toHaveAccessibleDescription('Choose a close date')
    expect(create).not.toHaveBeenCalled()
  })

  it('checks the value and probability are whole numbers in range', async () => {
    withLists()
    const { user } = renderForm()
    await loaded()

    await user.type(screen.getByLabelText('Value (USD)'), '12.50')
    const probability = screen.getByLabelText('Probability of close (%)')
    await user.clear(probability)
    await user.type(probability, '150')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a whole number of dollars')).toBeInTheDocument()
    expect(probability).toHaveAccessibleDescription('Enter a probability from 0 to 100')
  })
})

describe('DealForm: the main contact list', () => {
  it('waits for an organization before offering contacts', async () => {
    withLists()
    renderForm()
    await loaded()

    expect(field('Main contact')).toBeDisabled()
    expect(field('Main contact')).toHaveTextContent('Choose the organization first')
  })

  it("only offers the chosen organization's contacts", async () => {
    withLists()
    const { user } = renderForm()
    await loaded()

    await choose(user, 'Organization', 'Lakeside Cardiac')

    expect(field('Main contact')).toHaveTextContent('Choose a contact')
    expect(await optionsOf(user, 'Main contact')).toEqual(['Priya Shah', 'Omar Diaz'])
  })

  it('says when the organization has no contacts yet', async () => {
    withLists()
    const { user } = renderForm()
    await loaded()

    await choose(user, 'Organization', 'Quiet Clinic')

    expect(field('Main contact')).toHaveTextContent('No contacts here yet')
  })

  it('clears the main contact when another organization is chosen', async () => {
    withLists()
    const { user } = renderForm()
    await loaded()

    await choose(user, 'Organization', 'Lakeside Cardiac')
    await choose(user, 'Main contact', 'Omar Diaz')
    expect(field('Main contact')).toHaveTextContent('Omar Diaz')
    await choose(user, 'Organization', 'Northwind Health')

    expect(field('Main contact')).toHaveTextContent('Choose a contact')
  })

  it("keeps a deal's contact who has moved to another organization, labelled with it", async () => {
    withLists()
    const { user } = renderForm({ deal: { ...pilot, contact_id: 21 } })
    await loaded()

    await waitFor(() => expect(field('Main contact')).toHaveTextContent('Sam Lee'))
    expect(await optionsOf(user, 'Main contact')).toEqual([
      'Priya Shah',
      'Omar Diaz',
      'Sam Lee (Northwind Health)',
    ])

    await choose(user, 'Organization', 'Quiet Clinic')
    expect(field('Main contact')).toHaveTextContent('No contacts here yet')
  })

  it("labels a deal's contact with no organization", async () => {
    withLists()
    const { user } = renderForm({ deal: { ...pilot, contact_id: 31 } })
    await loaded()

    expect(await optionsOf(user, 'Main contact')).toContain('Nobody Here (no organization)')
  })
})

describe('DealForm: editing', () => {
  it('edits a deal, starting from its own details', async () => {
    const update = vi.fn(() => ({ ...pilot, value: 52000 }))
    withLists({ 'PATCH /deals/5': update })
    const { user, onSaved } = renderForm({ deal: pilot })
    await loaded()

    expect(screen.getByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Lakeside pilot')
    expect(field('Organization')).toHaveTextContent('Lakeside Cardiac')
    await waitFor(() => expect(field('Main contact')).toHaveTextContent('Priya Shah'))
    expect(field('Stage')).toHaveTextContent('Demo')
    expect(screen.getByLabelText('Value (USD)')).toHaveValue('48000')
    const value = screen.getByLabelText('Value (USD)')
    await user.clear(value)
    await user.type(value, '52000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Deal saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith({
      name: 'Lakeside pilot',
      organization_id: 1,
      contact_id: 11,
      stage: 'demo',
      value: 52000,
      probability: 25,
      close_date: '2027-01-15',
    })
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ value: 52000 }))
  })

  it('fills in the organization given for a deal that has none', async () => {
    withLists()
    renderForm({ deal: { ...pilot, organization_id: null, contact_id: null }, organizationId: 2 })
    await loaded()

    expect(field('Organization')).toHaveTextContent('Northwind Health')
    expect(field('Main contact')).toHaveTextContent('Choose a contact')
  })

  it('resets probability for a new stage, and closes today for Won or Lost; its own stage puts them back', async () => {
    withLists()
    const { user } = renderForm({ deal: pilot })
    await loaded()
    const probability = screen.getByLabelText('Probability of close (%)')
    const closeDate = screen.getByLabelText('Close date')

    await choose(user, 'Stage', 'Pilot & Results')
    expect(probability).toHaveValue('60')
    expect(closeDate).toHaveValue('2027-01-15')

    await choose(user, 'Stage', 'Won')
    expect(probability).toHaveValue('100')
    expect(closeDate).toHaveValue(TODAY)

    await choose(user, 'Stage', 'Lost')
    expect(probability).toHaveValue('0')
    expect(closeDate).toHaveValue(TODAY)

    await choose(user, 'Stage', 'Demo')
    expect(probability).toHaveValue('25')
    expect(closeDate).toHaveValue('2027-01-15')
  })

  it("shows the server's field errors under the right field", async () => {
    withLists({
      'PATCH /deals/5': reply(422, {
        errors: { contact_id: "Choose a contact at the deal's organization" },
      }),
    })
    const { user, onOpenChange } = renderForm({ deal: pilot })
    await loaded()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText("Choose a contact at the deal's organization")).toBeVisible()
    expect(field('Main contact')).toHaveAccessibleDescription(
      "Choose a contact at the deal's organization",
    )
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("says it couldn't save when the request fails", async () => {
    withLists({ 'PATCH /deals/5': reply(500) })
    const { user } = renderForm({ deal: pilot })
    await loaded()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save. Check that Accountable is running and try again.",
    )
  })

  it('closes without saving on Cancel', async () => {
    withLists()
    const { user, onOpenChange, onSaved } = renderForm({ deal: pilot })
    await loaded()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).not.toHaveBeenCalled()
  })
})
