import { act, screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { mockApi, reply, type Routes } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Contact, OrganizationListItem } from '../types'
import { ContactForm } from './ContactForm'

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

const organizations = [organization(1, 'Lakeside Cardiac'), organization(2, 'Northwind Health')]

const priya: Contact = {
  id: 4,
  organization_id: 1,
  organization_name: 'Lakeside Cardiac',
  name: 'Priya Shah',
  email: 'priya@lakeside.org',
  phone: '555-0101',
  job_title: 'Director',
  status: 'qualified',
  ...stamps,
}

function renderForm(props: { contact?: Contact; organizationId?: number } = {}) {
  const onOpenChange = vi.fn()
  const onSaved = vi.fn()
  const view = renderWithProviders(
    <ContactForm open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />,
  )
  return { ...view, onOpenChange, onSaved }
}

function withOrganizations(routes: Routes = {}) {
  return mockApi({ 'GET /organizations': organizations, ...routes })
}

async function choose(user: UserEvent, field: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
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

describe('ContactForm', () => {
  it('adds a contact as a lead, in the organization chosen', async () => {
    const create = vi.fn(() => ({ ...priya, id: 8, name: 'Sam Lee' }))
    withOrganizations({ 'POST /contacts': create })
    const { user, onOpenChange, onSaved } = renderForm()

    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Lead')
    await fill(user, screen.getByLabelText('Name'), 'Sam Lee')
    await choose(user, 'Organization', 'Northwind Health')
    await fill(user, screen.getByLabelText('Email'), 'sam@northwind.com')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Contact added')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith({
      name: 'Sam Lee',
      email: 'sam@northwind.com',
      phone: null,
      job_title: null,
      organization_id: 2,
      status: 'lead',
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }))
  })

  it('starts in the organization it was added from', async () => {
    withOrganizations()
    renderForm({ organizationId: 1 })

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent(
        'Lakeside Cardiac',
      ),
    )
  })

  it('says the organizations are loading until they arrive', async () => {
    withOrganizations()
    renderForm()

    const organizationField = screen.getByRole('combobox', { name: 'Organization' })
    expect(organizationField).toHaveTextContent('Loading…')
    expect(await screen.findByText('Choose an organization')).toBeInTheDocument()
  })

  it('shows required fields under their fields, without saving', async () => {
    const fetchMock = withOrganizations()
    const { user } = renderForm()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter an email address')
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveAccessibleDescription(
      'Choose an organization',
    )
    expect(fetchMock).not.toHaveBeenCalledWith('/api/contacts', expect.anything())
  })

  it('checks the email address looks like one', async () => {
    withOrganizations()
    const { user } = renderForm()

    await fill(user, screen.getByLabelText('Email'), 'priya at lakeside')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
  })

  it('edits a contact, starting from their own details', async () => {
    const update = vi.fn(() => ({ ...priya, status: 'customer' }))
    withOrganizations({ 'PATCH /contacts/4': update })
    const { user } = renderForm({ contact: priya })

    expect(screen.getByRole('dialog', { name: 'Edit contact' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Priya Shah')
    expect(screen.getByLabelText(/Phone/)).toHaveValue('555-0101')
    expect(screen.getByLabelText(/Job title/)).toHaveValue('Director')
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveTextContent(
        'Lakeside Cardiac',
      ),
    )
    await choose(user, 'Status', 'Customer')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Contact saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith({
      name: 'Priya Shah',
      email: 'priya@lakeside.org',
      phone: '555-0101',
      job_title: 'Director',
      organization_id: 1,
      status: 'customer',
    })
  })

  it('starts blank for a contact with no phone, job title or organization', () => {
    withOrganizations()
    renderForm({
      contact: { ...priya, phone: null, job_title: null, organization_id: null },
    })

    expect(screen.getByLabelText(/Phone/)).toHaveValue('')
    expect(screen.getByLabelText(/Job title/)).toHaveValue('')
  })

  it("shows the server's field errors under the right field", async () => {
    withOrganizations({
      'PATCH /contacts/4': reply(422, {
        errors: { email: 'A contact with this email already exists' },
      }),
    })
    const { user, onOpenChange } = renderForm({ contact: priya })

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('A contact with this email already exists')).toBeVisible()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'A contact with this email already exists',
    )
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("says it couldn't save when the request fails", async () => {
    withOrganizations({ 'PATCH /contacts/4': reply(503) })
    const { user } = renderForm({ contact: priya })

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save. Check that Accountable is running and try again.",
    )
  })

  it('closes without saving on Cancel', async () => {
    withOrganizations()
    const { user, onOpenChange, onSaved } = renderForm({ contact: priya })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).not.toHaveBeenCalled()
  })
})
