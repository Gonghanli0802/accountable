import { act, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Organization } from '../types'
import { OrganizationForm } from './OrganizationForm'

const lakeside: Organization = {
  id: 2,
  name: 'Lakeside Cardiac',
  website: 'https://lakesidecardiac.org',
  industry: 'Cardiac rehab',
  notes: 'Met at the conference',
  created_at: '2026-11-01T09:00:00',
  updated_at: '2026-11-01T09:00:00',
}

function renderForm(organization?: Organization) {
  const onOpenChange = vi.fn()
  const onSaved = vi.fn()
  const view = renderWithProviders(
    <OrganizationForm
      open
      onOpenChange={onOpenChange}
      organization={organization}
      onSaved={onSaved}
    />,
  )
  return { ...view, onOpenChange, onSaved }
}

/** Enters a whole value at once, as pasting does: typing it key by key makes the tests slow. */
async function fill(user: UserEvent, input: HTMLElement, text: string) {
  await user.click(input)
  await user.paste(text)
}

afterEach(() => {
  // Sonner keeps its toasts between tests; a toast left over would show in the next one.
  act(() => {
    toast.dismiss()
  })
  vi.unstubAllGlobals()
})

describe('OrganizationForm', () => {
  it('adds an organization, adding https:// to the website and leaving blanks out', async () => {
    const create = vi.fn(() => ({ ...lakeside, id: 9, name: 'Northwind' }))
    mockApi({ 'POST /organizations': create })
    const { user, onOpenChange, onSaved } = renderForm()

    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument()
    await fill(user, screen.getByLabelText('Name'), 'Northwind')
    await fill(user, screen.getByLabelText(/Website/), 'northwind.com')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Organization added')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith({
      name: 'Northwind',
      website: 'https://northwind.com',
      industry: null,
      notes: null,
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9, name: 'Northwind' }))
  })

  it('shows the required name and a bad website under their fields, without saving', async () => {
    const fetchMock = mockApi({})
    const { user } = renderForm()

    await fill(user, screen.getByLabelText(/Website/), 'not a website')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name')
    expect(screen.getByLabelText(/Website/)).toHaveAccessibleDescription(
      'Enter a valid web address',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('edits an organization, starting from its own details', async () => {
    const update = vi.fn(() => ({ ...lakeside, industry: 'Cardiology' }))
    mockApi({ 'PATCH /organizations/2': update })
    const { user, onSaved } = renderForm(lakeside)

    expect(screen.getByRole('dialog', { name: 'Edit organization' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Lakeside Cardiac')
    expect(screen.getByLabelText(/Website/)).toHaveValue('https://lakesidecardiac.org')
    expect(screen.getByLabelText(/Notes/)).toHaveValue('Met at the conference')
    const industry = screen.getByLabelText(/Industry/)
    await user.clear(industry)
    await fill(user, industry, 'Cardiology')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith({
      name: 'Lakeside Cardiac',
      website: 'https://lakesidecardiac.org',
      industry: 'Cardiology',
      notes: 'Met at the conference',
    })
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ industry: 'Cardiology' }))
  })

  it('starts blank for an organization with no website, industry or notes', () => {
    mockApi({})
    renderForm({ ...lakeside, website: null, industry: null, notes: null })

    expect(screen.getByLabelText(/Website/)).toHaveValue('')
    expect(screen.getByLabelText(/Industry/)).toHaveValue('')
    expect(screen.getByLabelText(/Notes/)).toHaveValue('')
  })

  it("shows the server's field errors under the right field", async () => {
    mockApi({
      'POST /organizations': reply(422, {
        errors: { name: 'An organization with this name already exists' },
      }),
    })
    const { user, onOpenChange } = renderForm()

    await fill(user, screen.getByLabelText('Name'), 'Lakeside Cardiac')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('An organization with this name already exists')).toBeVisible()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(
      'An organization with this name already exists',
    )
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("says it couldn't save when the request fails", async () => {
    mockApi({ 'POST /organizations': reply(500) })
    const { user, onOpenChange } = renderForm()

    await fill(user, screen.getByLabelText('Name'), 'Northwind')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save. Check that Accountable is running and try again.",
    )
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('closes without saving on Cancel', async () => {
    const fetchMock = mockApi({})
    const { user, onOpenChange, onSaved } = renderForm()

    await fill(user, screen.getByLabelText('Name'), 'Northwind')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
