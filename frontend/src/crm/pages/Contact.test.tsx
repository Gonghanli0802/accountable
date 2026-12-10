import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply, type Routes } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Activity, ContactDetail } from '../types'
import { Contact } from './Contact'

const CONTACT: ContactDetail = {
  added_by: null,
  changed_by: null,
  id: 5,
  created_at: '2026-01-01T09:00:00',
  updated_at: '2026-01-01T09:00:00',
  name: 'Dana Park',
  organization_id: 1,
  organization_name: 'Lakeside Cardiac Rehab',
  email: 'dana@example.com',
  phone: '555-0101',
  job_title: 'Program Director',
  status: 'qualified',
  deals: [
    {
      id: 3,
      name: 'Lakeside pilot',
      stage: 'demo',
      value: 48000,
      probability: 20,
      close_date: '2099-03-01',
      organization_id: 1,
      organization_name: 'Lakeside Cardiac Rehab',
    },
  ],
}

const CALL: Activity = {
  added_by: null,
  changed_by: null,
  id: 40,
  created_at: '2026-11-20T10:00:00',
  updated_at: '2026-11-20T10:00:00',
  contact_id: 5,
  deal_id: 3,
  type: 'call',
  description: 'Talked through the pilot',
  occurred_at: '2026-11-20T10:00:00',
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
  contact_name: 'Dana Park',
  deal_name: 'Lakeside pilot',
}

function renderContact(route = '/contacts/5') {
  return renderWithProviders(<Contact />, {
    route,
    path: '/contacts/:id',
    routes: [{ path: '/contacts', element: <h1>Contacts table</h1> }],
  })
}

function mockContact(contact: Partial<ContactDetail>, more: Routes = {}) {
  return mockApi({
    'GET /contacts/5': { ...CONTACT, ...contact },
    'GET /activities?contact_id=5': [],
    ...more,
  })
}

function detail(label: string) {
  const details = screen.getByRole('region', { name: 'Details' })
  return within(details).getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement
}

describe('Contact', () => {
  it('shows who added it and who last changed it, as chips under the title', async () => {
    mockContact({
      added_by: 'Sam Okoro',
      changed_by: 'Nina Hart',
      created_at: '2026-12-03T10:00:00',
      updated_at: '2026-12-09T16:00:00',
    })
    renderContact()

    await screen.findByRole('heading', { name: 'Dana Park' })
    const banner = screen.getByRole('banner')
    expect(banner).toHaveTextContent('Added by Sam Okoro · 3 Dec 2026')
    expect(banner).toHaveTextContent('Last changed by Nina Hart · 9 Dec 2026')
  })

  it('shows "Sample data" for a record nobody added', async () => {
    mockContact({})
    renderContact()

    await screen.findByRole('heading', { name: 'Dana Park' })
    expect(screen.getByRole('banner')).toHaveTextContent('Sample data')
    expect(screen.getByRole('banner')).not.toHaveTextContent('Added by')
  })

  it('shows the header row, with the search box, while it loads', async () => {
    mockContact({})
    renderWithProviders(<Contact />, {
      ...{ route: '/contacts/5', path: '/contacts/:id' },
      header: { search: <input aria-label="Search" /> },
    })

    const banner = screen.getByRole('banner')
    expect(banner).toContainElement(screen.getByRole('status'))
    expect(within(banner).getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
    expect(within(banner).getByRole('link', { name: '← Contacts' })).toBeInTheDocument()
    await screen.findByRole('heading', { name: 'Dana Park' })
  })

  it('shows their details, with links to their organization and email', async () => {
    mockContact({})
    renderContact()

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(await screen.findByRole('heading', { name: 'Dana Park' })).toBeInTheDocument()
    expect(screen.getByText('Program Director at Lakeside Cardiac Rehab')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Contacts' })).toHaveAttribute('href', '/contacts')
    const details = screen.getByRole('region', { name: 'Details' })
    expect(details).toHaveTextContent('Qualified')
    expect(within(detail('Organization')).getByRole('link')).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(detail('Job title')).toHaveTextContent('Program Director')
    expect(within(detail('Email')).getByRole('link')).toHaveAttribute(
      'href',
      'mailto:dana@example.com',
    )
    expect(detail('Phone')).toHaveTextContent('555-0101')
  })

  it('lists the deals where they are the main contact, and their timeline', async () => {
    mockContact({}, { 'GET /activities?contact_id=5': [CALL] })
    renderContact()

    const deals = await screen.findByRole('region', { name: 'Deals' })
    const link = within(deals).getByRole('link', { name: 'Lakeside pilot' })
    expect(link).toHaveAttribute('href', '/deals/3')
    expect(deals).toHaveTextContent('$48,000 USD · closes 1 Mar 2099')
    expect(deals).toHaveTextContent('Demo')

    const timeline = screen.getByRole('region', { name: 'Timeline' })
    expect(await within(timeline).findByText('Talked through the pilot')).toBeInTheDocument()
    expect(within(timeline).getByRole('link', { name: 'Lakeside pilot' })).toHaveAttribute(
      'href',
      '/deals/3',
    )
  })

  it('shows empty lists and "None" for the missing details', async () => {
    mockContact({ deals: [], job_title: null, phone: null })
    renderContact()

    await screen.findByRole('heading', { name: 'Dana Park' })
    expect(screen.getByRole('banner')).toHaveTextContent(
      /Dana ParkLakeside Cardiac RehabSample dataEdit/,
    )
    expect(
      within(screen.getByRole('region', { name: 'Deals' })).getByText('No deals yet'),
    ).toBeInTheDocument()
    expect(detail('Job title')).toHaveTextContent('None')
    expect(detail('Phone')).toHaveTextContent('None')
    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
  })

  it('shows "No organization" where the link was removed', async () => {
    mockContact({ organization_id: null, organization_name: null, job_title: null })
    renderContact()

    await screen.findByRole('heading', { name: 'Dana Park' })
    expect(screen.getByText('Contact')).toBeInTheDocument()
    expect(detail('Organization')).toHaveTextContent('No organization')
  })

  it('shows "Not found" with a link back for an unknown id', async () => {
    mockApi({ 'GET /contacts/99': reply(404, { detail: 'Contact not found' }) })
    renderContact('/contacts/99')

    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute(
      'href',
      '/contacts',
    )
  })

  it("says it couldn't load when the request fails", async () => {
    mockApi({ 'GET /contacts/5': reply(500) })
    renderContact()

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
  })

  it('opens the edit form with their values', async () => {
    mockContact({}, { 'GET /organizations': [] })
    const { user } = renderContact()

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Dana Park')
  })

  it('deletes them after asking, then goes to the contacts table', async () => {
    const fetchMock = mockContact(
      {},
      {
        'GET /contacts/5/delete-preview': {
          kind: 'contact',
          id: 5,
          name: 'Dana Park',
          deletes: { deals: 0, activities: 3 },
          keeps: { contacts: 0, deals: 1 },
        },
        'DELETE /contacts/5': {},
      },
    )
    const { user } = renderContact()

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete contact' })
    await within(dialog).findByText(
      'Delete Dana Park? This also deletes 3 activities. 1 deal will be kept, with no main contact.',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete contact' }))

    expect(await screen.findByRole('heading', { name: 'Contacts table' })).toBeInTheDocument()
    expect(screen.getByText('Contact deleted')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/contacts/5',
      expect.objectContaining({ method: 'DELETE' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
