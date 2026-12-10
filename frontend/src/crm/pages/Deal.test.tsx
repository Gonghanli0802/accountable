import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply, type Routes } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Deal as DealRecord } from '../types'
import { Deal } from './Deal'

const DEAL: DealRecord = {
  added_by: null,
  changed_by: null,
  id: 3,
  created_at: '2026-01-01T09:00:00',
  updated_at: '2026-01-01T09:00:00',
  name: 'Lakeside pilot',
  organization_id: 1,
  organization_name: 'Lakeside Cardiac Rehab',
  contact_id: 5,
  contact_name: 'Dana Park',
  contact_organization_id: 1,
  contact_organization_name: 'Lakeside Cardiac Rehab',
  stage: 'demo',
  value: 48000,
  probability: 20,
  close_date: '2099-03-01',
  position: 0,
  lost_at_stage: null,
}

function renderDeal(route = '/deals/3') {
  return renderWithProviders(<Deal />, {
    route,
    path: '/deals/:id',
    routes: [{ path: '/deals', element: <h1>Deals table</h1> }],
  })
}

function mockDeal(deal: Partial<DealRecord>, more: Routes = {}) {
  return mockApi({
    'GET /deals/3': { ...DEAL, ...deal },
    'GET /activities?deal_id=3': [],
    ...more,
  })
}

/** The value beside a label in the Details panel. */
function detail(label: string) {
  const details = screen.getByRole('region', { name: 'Details' })
  return within(details).getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement
}

describe('Deal', () => {
  it('shows who added it and who last changed it, as chips under the title', async () => {
    mockDeal({
      added_by: 'Sam Okoro',
      changed_by: 'Nina Hart',
      created_at: '2026-12-03T10:00:00',
      updated_at: '2026-12-09T16:00:00',
    })
    renderDeal()

    await screen.findByRole('heading', { name: 'Lakeside pilot' })
    const banner = screen.getByRole('banner')
    expect(banner).toHaveTextContent('Added by Sam Okoro · 3 Dec 2026')
    expect(banner).toHaveTextContent('Last changed by Nina Hart · 9 Dec 2026')
  })

  it('shows "Sample data" for a record nobody added', async () => {
    mockDeal({})
    renderDeal()

    await screen.findByRole('heading', { name: 'Lakeside pilot' })
    expect(screen.getByRole('banner')).toHaveTextContent('Sample data')
    expect(screen.getByRole('banner')).not.toHaveTextContent('Added by')
  })

  it('shows the header row, with the search box, while it loads', async () => {
    mockDeal({})
    renderWithProviders(<Deal />, {
      ...{ route: '/deals/3', path: '/deals/:id' },
      header: { search: <input aria-label="Search" /> },
    })

    const banner = screen.getByRole('banner')
    expect(banner).toContainElement(screen.getByRole('status'))
    expect(within(banner).getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
    expect(within(banner).getByRole('link', { name: '← Deals' })).toBeInTheDocument()
    await screen.findByRole('heading', { name: 'Lakeside pilot' })
  })

  it('shows its details, with links to its organization and main contact', async () => {
    mockDeal({})
    renderDeal()

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(await screen.findByRole('heading', { name: 'Lakeside pilot' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Deals' })).toHaveAttribute('href', '/deals')
    expect(within(detail('Organization')).getByRole('link')).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(detail('Main contact')).getByRole('link', { name: 'Dana Park' })).toHaveAttribute(
      'href',
      '/contacts/5',
    )
    expect(detail('Main contact')).not.toHaveTextContent('Now at')
    expect(detail('Stage')).toHaveTextContent(/^Demo$/)
    expect(detail('Value')).toHaveTextContent('$48,000 USD')
    expect(detail('Probability')).toHaveTextContent(/^20%$/)
    expect(detail('Expected revenue')).toHaveTextContent('$9,600 USD')
    expect(detail('Close date')).toHaveTextContent(/^1 Mar 2099$/)
    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
  })

  it('shows "Late", a hand-set probability and where the main contact is now', async () => {
    mockDeal({
      stage: 'pilot_results',
      probability: 55,
      close_date: '2020-01-15',
      contact_organization_id: 2,
      contact_organization_name: 'Summit Health',
    })
    renderDeal()

    await screen.findByRole('heading', { name: 'Lakeside pilot' })
    expect(detail('Close date')).toHaveTextContent('15 Jan 2020Late')
    expect(detail('Probability')).toHaveTextContent('55% (set by hand)')
    expect(detail('Main contact')).toHaveTextContent('Now at Summit Health')
  })

  it('shows the stage a lost deal was lost at, and a closed deal is never late', async () => {
    mockDeal({
      stage: 'lost',
      lost_at_stage: 'follow_up_intro_call',
      probability: 0,
      close_date: '2020-01-15',
    })
    renderDeal()

    await screen.findByRole('heading', { name: 'Lakeside pilot' })
    expect(detail('Stage')).toHaveTextContent('LostLost at Follow-up Intro Call')
    expect(detail('Close date')).not.toHaveTextContent('Late')
  })

  it('shows "No organization" and "No contact" where a link was removed', async () => {
    mockDeal({
      organization_id: null,
      organization_name: null,
      contact_id: null,
      contact_name: null,
      contact_organization_id: null,
      contact_organization_name: null,
    })
    renderDeal()

    await screen.findByRole('heading', { name: 'Lakeside pilot' })
    expect(screen.getByText('Deal')).toBeInTheDocument()
    expect(detail('Organization')).toHaveTextContent('No organization')
    expect(detail('Main contact')).toHaveTextContent('No contact')
  })

  it('shows "Not found" with a link back for an unknown id', async () => {
    mockApi({ 'GET /deals/99': reply(404, { detail: 'Deal not found' }) })
    renderDeal('/deals/99')

    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals')
  })

  it('shows "Not found" for an address that cannot be an id, without asking the server', async () => {
    const fetchMock = mockApi({})
    renderDeal('/deals/abc')

    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("says it couldn't load when the request fails", async () => {
    mockApi({ 'GET /deals/3': reply(500) })
    renderDeal()

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
  })

  it('opens the edit form with its values', async () => {
    mockDeal({}, { 'GET /organizations': [], 'GET /contacts': [] })
    const { user } = renderDeal()

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Lakeside pilot')
  })

  it('deletes it after asking, then goes to the deals table', async () => {
    const fetchMock = mockDeal(
      {},
      {
        'GET /deals/3/delete-preview': {
          kind: 'deal',
          id: 3,
          name: 'Lakeside pilot',
          deletes: { deals: 0, activities: 0 },
          keeps: { contacts: 0, deals: 0 },
        },
        'DELETE /deals/3': {},
      },
    )
    const { user } = renderDeal()

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete deal' })
    await within(dialog).findByText('Delete Lakeside pilot?')
    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }))

    expect(await screen.findByRole('heading', { name: 'Deals table' })).toBeInTheDocument()
    expect(screen.getByText('Deal deleted')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/deals/3',
      expect.objectContaining({ method: 'DELETE' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
