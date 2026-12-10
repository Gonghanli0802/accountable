import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Deal } from '../types'
import { Deals } from './Deals'

const PAST = '2020-01-15'
const FUTURE = '2099-06-30'

function deal(fields: Partial<Deal> & Pick<Deal, 'id' | 'name'>): Deal {
  return {
    added_by: null,
    changed_by: null,
    created_at: '2026-01-01T09:00:00',
    updated_at: '2026-01-01T09:00:00',
    organization_id: 1,
    organization_name: 'Lakeside Cardiac Rehab',
    contact_id: 5,
    contact_name: 'Dana Park',
    contact_organization_id: 1,
    contact_organization_name: 'Lakeside Cardiac Rehab',
    stage: 'demo',
    value: 48000,
    probability: 20,
    close_date: FUTURE,
    position: 0,
    lost_at_stage: null,
    ...fields,
  }
}

const DEALS: Deal[] = [
  deal({ id: 1, name: 'Lakeside pilot', stage: 'demo', close_date: '2099-03-01' }),
  deal({
    id: 2,
    name: 'Harbor rollout',
    stage: 'intro_call',
    probability: 5,
    value: 10000,
    close_date: PAST,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
  }),
  deal({
    id: 3,
    name: 'Summit renewal',
    stage: 'won',
    probability: 100,
    close_date: '2019-05-01',
    organization_id: 2,
    organization_name: 'Summit Health',
    contact_id: 6,
    contact_name: 'Ravi Shah',
  }),
]

const renderDeals = () => renderWithProviders(<Deals />, { route: '/deals', path: '/deals' })

/** The names in the Name column, top to bottom. */
function dealNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

describe('Deals', () => {
  it('shows each deal with links to its page, organization and main contact', async () => {
    mockApi({ 'GET /deals': DEALS })
    renderDeals()

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    const row = (await screen.findByRole('link', { name: 'Lakeside pilot' })).closest('tr')!
    expect(within(row).getByRole('link', { name: 'Lakeside pilot' })).toHaveAttribute(
      'href',
      '/deals/1',
    )
    expect(within(row).getByRole('link', { name: 'Lakeside Cardiac Rehab' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(row).getByRole('link', { name: 'Dana Park' })).toHaveAttribute(
      'href',
      '/contacts/5',
    )
    expect(row).toHaveTextContent('Demo')
    expect(row).toHaveTextContent('$48,000')
    expect(row).toHaveTextContent('20%')
    expect(row).toHaveTextContent('$9,600')
    expect(row).toHaveTextContent('1 Mar 2099')
  })

  it('shows "No organization" and "No contact" where a link was removed', async () => {
    mockApi({ 'GET /deals': DEALS })
    renderDeals()

    const row = (await screen.findByRole('link', { name: 'Harbor rollout' })).closest('tr')!
    expect(row).toHaveTextContent('No organization')
    expect(row).toHaveTextContent('No contact')
  })

  it('marks an open deal past its close date as late, but not a closed one', async () => {
    mockApi({ 'GET /deals': DEALS })
    renderDeals()

    const late = (await screen.findByRole('link', { name: 'Harbor rollout' })).closest('tr')!
    expect(within(late).getByText('Late')).toBeInTheDocument()
    const won = screen.getByRole('link', { name: 'Summit renewal' }).closest('tr')!
    expect(within(won).queryByText('Late')).not.toBeInTheDocument()
    const onTime = screen.getByRole('link', { name: 'Lakeside pilot' }).closest('tr')!
    expect(within(onTime).queryByText('Late')).not.toBeInTheDocument()
  })

  it('sorts by close date first, and by stage in pipeline order', async () => {
    mockApi({ 'GET /deals': DEALS })
    const { user } = renderDeals()

    await screen.findByRole('link', { name: 'Lakeside pilot' })
    expect(dealNames()).toEqual(['Summit renewal', 'Harbor rollout', 'Lakeside pilot'])

    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(dealNames()).toEqual(['Harbor rollout', 'Lakeside pilot', 'Summit renewal'])

    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(dealNames()).toEqual(['Summit renewal', 'Lakeside pilot', 'Harbor rollout'])
  })

  it('sorts by organization, main contact and expected revenue, A to Z then back', async () => {
    mockApi({ 'GET /deals': DEALS })
    const { user } = renderDeals()
    await screen.findByRole('link', { name: 'Lakeside pilot' })

    for (const heading of ['Organization', 'Main contact', 'Expected revenue']) {
      const button = screen.getByRole('button', { name: heading })
      await user.click(button)
      expect(dealNames()).toEqual(['Harbor rollout', 'Lakeside pilot', 'Summit renewal'])
      await user.click(button)
      expect(dealNames()).toEqual(['Summit renewal', 'Lakeside pilot', 'Harbor rollout'])
    }
  })

  it('searches by name, organization, main contact and stage', async () => {
    mockApi({ 'GET /deals': DEALS })
    const { user } = renderDeals()
    const search = await screen.findByRole('searchbox', { name: 'Search deals' })

    await user.type(search, 'summit')
    expect(dealNames()).toEqual(['Summit renewal'])

    await user.clear(search)
    await user.type(search, 'INTRO CALL')
    expect(dealNames()).toEqual(['Harbor rollout'])

    await user.clear(search)
    await user.type(search, 'dana')
    expect(dealNames()).toEqual(['Lakeside pilot'])

    await user.clear(search)
    await user.type(search, 'xyz')
    expect(screen.getByText("No matches for 'xyz'")).toBeInTheDocument()
  })

  it('shows the empty state, whose button opens the add form', async () => {
    mockApi({ 'GET /deals': [], 'GET /organizations': [], 'GET /contacts': [] })
    const { user } = renderDeals()

    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Add deal' })
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1])

    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('')
  })

  it("says it couldn't load when the request fails", async () => {
    mockApi({ 'GET /deals': reply(500) })
    renderDeals()

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
  })

  it("opens a row's edit form with its values, and closes it", async () => {
    mockApi({ 'GET /deals': DEALS, 'GET /organizations': [], 'GET /contacts': [] })
    const { user } = renderDeals()

    await user.click(await screen.findByRole('button', { name: 'Edit Lakeside pilot' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Lakeside pilot')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it("deletes a row's deal after asking", async () => {
    let deleted = false
    const fetchMock = mockApi({
      'GET /deals': () => (deleted ? DEALS.slice(1) : DEALS),
      'GET /deals/1/delete-preview': {
        kind: 'deal',
        id: 1,
        name: 'Lakeside pilot',
        deletes: { deals: 0, activities: 2 },
        keeps: { contacts: 0, deals: 0 },
      },
      'DELETE /deals/1': () => {
        deleted = true
        return {}
      },
    })
    const { user } = renderDeals()

    await user.click(await screen.findByRole('button', { name: 'Delete Lakeside pilot' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete deal' })
    expect(
      await within(dialog).findByText('Delete Lakeside pilot? This also deletes 2 activities.'),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Lakeside pilot' })).not.toBeInTheDocument(),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/deals/1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('closes the delete dialog on Cancel without deleting', async () => {
    const fetchMock = mockApi({
      'GET /deals': DEALS,
      'GET /deals/2/delete-preview': {
        kind: 'deal',
        id: 2,
        name: 'Harbor rollout',
        deletes: { deals: 0, activities: 0 },
        keeps: { contacts: 0, deals: 0 },
      },
    })
    const { user } = renderDeals()

    await user.click(await screen.findByRole('button', { name: 'Delete Harbor rollout' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete deal' })
    await within(dialog).findByText('Delete Harbor rollout?')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const methods = fetchMock.mock.calls.map(([, init]) => init?.method ?? 'GET')
    expect(methods).not.toContain('DELETE')
  })
})
