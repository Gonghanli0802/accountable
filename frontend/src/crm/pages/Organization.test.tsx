import { focusManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply, type Routes } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { OrganizationDetail, OrganizationListItem } from '../types'
import { Organization } from './Organization'

const ORGANIZATION: OrganizationDetail = {
  added_by: null,
  changed_by: null,
  id: 1,
  created_at: '2026-01-01T09:00:00',
  updated_at: '2026-01-01T09:00:00',
  name: 'Lakeside Cardiac Rehab',
  website: 'https://lakeside.example.com',
  industry: 'Cardiac rehab',
  notes: 'Prefers calls on Tuesdays',
  contacts: [
    {
      id: 5,
      name: 'Dana Park',
      job_title: 'Program Director',
      status: 'qualified',
      email: 'dana@example.com',
    },
  ],
  deals: [
    {
      id: 3,
      name: 'Lakeside pilot',
      stage: 'pilot_results',
      value: 48000,
      probability: 60,
      close_date: '2099-03-01',
    },
  ],
}

const LIST_ITEM: OrganizationListItem = {
  ...ORGANIZATION,
  contact_count: 1,
  open_deal_count: 1,
  open_pipeline: 48000,
}

function renderOrganization(route = '/organizations/1') {
  return renderWithProviders(<Organization />, {
    route,
    path: '/organizations/:id',
    routes: [{ path: '/organizations', element: <h1>Organizations table</h1> }],
  })
}

function mockOrganization(organization: Partial<OrganizationDetail>, more: Routes = {}) {
  return mockApi({ 'GET /organizations/1': { ...ORGANIZATION, ...organization }, ...more })
}

function detail(label: string) {
  const details = screen.getByRole('region', { name: 'Details' })
  return within(details).getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement
}

/** The tab comes back into focus, so the page fetches its data again (decision 23). */
function refocus() {
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

afterEach(() => {
  focusManager.setFocused(undefined)
})

describe('Organization', () => {
  it('shows who added it and who last changed it, as chips under the title', async () => {
    mockOrganization({
      added_by: 'Sam Okoro',
      changed_by: 'Nina Hart',
      created_at: '2026-12-03T10:00:00',
      updated_at: '2026-12-09T16:00:00',
    })
    renderOrganization()

    await screen.findByRole('heading', { name: 'Lakeside Cardiac Rehab' })
    const banner = screen.getByRole('banner')
    expect(banner).toHaveTextContent('Added by Sam Okoro · 3 Dec 2026')
    expect(banner).toHaveTextContent('Last changed by Nina Hart · 9 Dec 2026')
  })

  it('shows "Sample data" for a record nobody added', async () => {
    mockOrganization({})
    renderOrganization()

    await screen.findByRole('heading', { name: 'Lakeside Cardiac Rehab' })
    expect(screen.getByRole('banner')).toHaveTextContent('Sample data')
    expect(screen.getByRole('banner')).not.toHaveTextContent('Added by')
  })

  it('shows the header row, with the search box, while it loads', async () => {
    mockOrganization({})
    renderWithProviders(<Organization />, {
      ...{ route: '/organizations/1', path: '/organizations/:id' },
      header: { search: <input aria-label="Search" /> },
    })

    const banner = screen.getByRole('banner')
    expect(banner).toContainElement(screen.getByRole('status'))
    expect(within(banner).getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
    expect(within(banner).getByRole('link', { name: '← Organizations' })).toBeInTheDocument()
    await screen.findByRole('heading', { name: 'Lakeside Cardiac Rehab' })
  })

  it('shows its details', async () => {
    mockOrganization({})
    renderOrganization()

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(
      await screen.findByRole('heading', { name: 'Lakeside Cardiac Rehab' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Cardiac rehab')
    expect(screen.getByRole('link', { name: '← Organizations' })).toHaveAttribute(
      'href',
      '/organizations',
    )
    expect(
      within(detail('Website')).getByRole('link', { name: 'lakeside.example.com' }),
    ).toHaveAttribute('href', 'https://lakeside.example.com')
    expect(detail('Industry')).toHaveTextContent('Cardiac rehab')
    expect(detail('Notes')).toHaveTextContent('Prefers calls on Tuesdays')
  })

  it('lists its contacts and deals, each a link', async () => {
    mockOrganization({})
    renderOrganization()

    const contacts = await screen.findByRole('region', { name: 'Contacts' })
    expect(within(contacts).getByRole('link', { name: 'Dana Park' })).toHaveAttribute(
      'href',
      '/contacts/5',
    )
    expect(contacts).toHaveTextContent('Program Director')
    expect(contacts).toHaveTextContent('Qualified')

    const deals = screen.getByRole('region', { name: 'Deals' })
    expect(within(deals).getByRole('link', { name: 'Lakeside pilot' })).toHaveAttribute(
      'href',
      '/deals/3',
    )
    expect(deals).toHaveTextContent('$48,000 USD · closes 1 Mar 2099')
    expect(deals).toHaveTextContent('Pilot & Results')
  })

  it('shows empty lists and "None" for the missing details', async () => {
    mockOrganization({ website: null, industry: null, notes: null, contacts: [], deals: [] })
    renderOrganization()

    await screen.findByRole('heading', { name: 'Lakeside Cardiac Rehab' })
    expect(screen.getByText('Organization')).toBeInTheDocument()
    expect(detail('Website')).toHaveTextContent('None')
    expect(detail('Industry')).toHaveTextContent('None')
    expect(detail('Notes')).toHaveTextContent('None')
    const contacts = screen.getByRole('region', { name: 'Contacts' })
    expect(within(contacts).getByText('No contacts yet')).toBeInTheDocument()
    const deals = screen.getByRole('region', { name: 'Deals' })
    expect(within(deals).getByText('No deals yet')).toBeInTheDocument()
  })

  it('shows "Not found" with a link back for an unknown id', async () => {
    mockApi({ 'GET /organizations/99': reply(404, { detail: 'Organization not found' }) })
    renderOrganization('/organizations/99')

    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to organizations' })).toHaveAttribute(
      'href',
      '/organizations',
    )
  })

  it("says it couldn't load when the request fails, under the header row with its search box", async () => {
    mockApi({ 'GET /organizations/1': reply(500) })
    renderWithProviders(<Organization />, {
      ...{ route: '/organizations/1', path: '/organizations/:id' },
      header: { search: <input aria-label="Search" /> },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
    expect(within(banner).getByRole('link', { name: '← Organizations' })).toBeInTheDocument()
  })

  it("keeps the page and what's typed in an open form when fetching it again fails", async () => {
    let failing = false
    mockApi({ 'GET /organizations/1': () => (failing ? reply(503) : ORGANIZATION) })
    const { user } = renderOrganization()
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    const notes = within(dialog).getByLabelText(/Notes/)
    await user.clear(notes)
    await user.type(notes, 'A draft')

    failing = true
    refocus()
    // The open dialog hides the rest of the page from screen readers, so find the message by its text.
    expect(await screen.findByText(COULDNT_LOAD)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Edit organization' })).toBe(dialog)
    expect(notes).toHaveValue('A draft')

    failing = false
    refocus()
    await waitFor(() => expect(screen.queryByText(COULDNT_LOAD)).not.toBeInTheDocument())
    expect(notes).toHaveValue('A draft')
  })

  it('shows "Not found" when fetching it again finds a teammate has deleted it', async () => {
    let deleted = false
    mockApi({
      'GET /organizations/1': () => (deleted ? reply(404, { detail: 'Not found' }) : ORGANIZATION),
    })
    renderOrganization()
    await screen.findByRole('heading', { name: 'Lakeside Cardiac Rehab' })

    deleted = true
    refocus()
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
  })

  it('opens the edit form with its values', async () => {
    mockOrganization({})
    const { user } = renderOrganization()

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Lakeside Cardiac Rehab')
  })

  it('adds a contact with the organization already chosen', async () => {
    mockOrganization({}, { 'GET /organizations': [LIST_ITEM] })
    const { user } = renderOrganization()

    const contacts = await screen.findByRole('region', { name: 'Contacts' })
    await user.click(within(contacts).getByRole('button', { name: 'Add contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add contact' })
    await waitFor(() =>
      expect(within(dialog).getByLabelText('Organization')).toHaveTextContent(
        'Lakeside Cardiac Rehab',
      ),
    )
  })

  it('adds a deal with the organization already chosen', async () => {
    mockOrganization({}, { 'GET /organizations': [LIST_ITEM], 'GET /contacts': [] })
    const { user } = renderOrganization()

    const deals = await screen.findByRole('region', { name: 'Deals' })
    await user.click(within(deals).getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    await waitFor(() =>
      expect(within(dialog).getByLabelText('Organization')).toHaveTextContent(
        'Lakeside Cardiac Rehab',
      ),
    )
  })

  it('deletes it after asking, then goes to the organizations table', async () => {
    const fetchMock = mockOrganization(
      {},
      {
        'GET /organizations/1/delete-preview': {
          kind: 'organization',
          id: 1,
          name: 'Lakeside Cardiac Rehab',
          deletes: { deals: 1, activities: 0 },
          keeps: { contacts: 1, deals: 0 },
        },
        'DELETE /organizations/1': {},
      },
    )
    const { user } = renderOrganization()

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete organization' })
    await within(dialog).findByText(
      'Delete Lakeside Cardiac Rehab? This also deletes 1 deal. 1 contact will be kept, with no organization.',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }))

    expect(await screen.findByRole('heading', { name: 'Organizations table' })).toBeInTheDocument()
    expect(screen.getByText('Organization deleted')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/organizations/1',
      expect.objectContaining({ method: 'DELETE' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
