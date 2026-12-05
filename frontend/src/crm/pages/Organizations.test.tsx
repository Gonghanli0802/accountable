import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { OrganizationListItem } from '../types'
import { Organizations } from './Organizations'

function organization(
  fields: Partial<OrganizationListItem> & Pick<OrganizationListItem, 'id' | 'name'>,
): OrganizationListItem {
  return {
    created_at: '2026-01-01T09:00:00',
    updated_at: '2026-01-01T09:00:00',
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_pipeline: 0,
    ...fields,
  }
}

const ORGANIZATIONS: OrganizationListItem[] = [
  organization({
    id: 1,
    name: 'Lakeside Cardiac Rehab',
    website: 'https://lakeside.example.com/',
    industry: 'Cardiac rehab',
    contact_count: 3,
    open_deal_count: 2,
    open_pipeline: 58000,
  }),
  organization({
    id: 2,
    name: 'Summit Health',
    website: 'http://summit.example.org',
    industry: 'Hospital',
    contact_count: 1,
  }),
  organization({ id: 3, name: 'Bayview Clinic' }),
]

const renderOrganizations = () =>
  renderWithProviders(<Organizations />, { route: '/organizations', path: '/organizations' })

function organizationNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

describe('Organizations', () => {
  it('shows each organization with a link to its page and its website', async () => {
    mockApi({ 'GET /organizations': ORGANIZATIONS })
    renderOrganizations()

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    const row = (await screen.findByRole('link', { name: 'Lakeside Cardiac Rehab' })).closest('tr')!
    expect(within(row).getByRole('link', { name: 'Lakeside Cardiac Rehab' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(row).getByRole('link', { name: 'lakeside.example.com' })).toHaveAttribute(
      'href',
      'https://lakeside.example.com/',
    )
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    expect(cells.slice(1, 6)).toEqual([
      'Cardiac rehab',
      'lakeside.example.com',
      '3',
      '2',
      '$58,000 USD',
    ])
  })

  it('leaves the website empty when there is none', async () => {
    mockApi({ 'GET /organizations': ORGANIZATIONS })
    renderOrganizations()

    const row = (await screen.findByRole('link', { name: 'Bayview Clinic' })).closest('tr')!
    expect(within(row).getAllByRole('link')).toHaveLength(1)
  })

  it('sorts by name first, and by industry or website', async () => {
    mockApi({ 'GET /organizations': ORGANIZATIONS })
    const { user } = renderOrganizations()
    await screen.findByRole('link', { name: 'Bayview Clinic' })
    expect(organizationNames()).toEqual([
      'Bayview Clinic',
      'Lakeside Cardiac Rehab',
      'Summit Health',
    ])

    await user.click(screen.getByRole('button', { name: 'Industry' }))
    expect(organizationNames()).toEqual([
      'Bayview Clinic',
      'Lakeside Cardiac Rehab',
      'Summit Health',
    ])
    await user.click(screen.getByRole('button', { name: 'Industry' }))
    expect(organizationNames()).toEqual([
      'Summit Health',
      'Lakeside Cardiac Rehab',
      'Bayview Clinic',
    ])

    await user.click(screen.getByRole('button', { name: 'Website' }))
    expect(organizationNames()).toEqual([
      'Bayview Clinic',
      'Summit Health',
      'Lakeside Cardiac Rehab',
    ])
  })

  it('searches by name, industry and website', async () => {
    mockApi({ 'GET /organizations': ORGANIZATIONS })
    const { user } = renderOrganizations()
    const search = await screen.findByRole('searchbox', { name: 'Search organizations' })

    await user.type(search, 'HOSPITAL')
    expect(organizationNames()).toEqual(['Summit Health'])

    await user.clear(search)
    await user.type(search, 'lakeside.example')
    expect(organizationNames()).toEqual(['Lakeside Cardiac Rehab'])

    await user.clear(search)
    await user.type(search, 'bay')
    expect(organizationNames()).toEqual(['Bayview Clinic'])

    await user.clear(search)
    await user.type(search, 'xyz')
    expect(screen.getByText("No matches for 'xyz'")).toBeInTheDocument()
  })

  it('shows the empty state, whose button opens the add form', async () => {
    mockApi({ 'GET /organizations': [] })
    const { user } = renderOrganizations()

    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Add organization' })
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1])

    const dialog = await screen.findByRole('dialog', { name: 'Add organization' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('')
  })

  it("says it couldn't load when the request fails", async () => {
    mockApi({ 'GET /organizations': reply(500) })
    renderOrganizations()

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
  })

  it("opens a row's edit form with its values, and closes it", async () => {
    mockApi({ 'GET /organizations': ORGANIZATIONS })
    const { user } = renderOrganizations()

    await user.click(await screen.findByRole('button', { name: 'Edit Summit Health' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Summit Health')
    expect(within(dialog).getByLabelText(/Industry/)).toHaveValue('Hospital')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it("opens a row's delete dialog with what the delete removes and keeps, and closes it", async () => {
    mockApi({
      'GET /organizations': ORGANIZATIONS,
      'GET /organizations/1/delete-preview': {
        kind: 'organization',
        id: 1,
        name: 'Lakeside Cardiac Rehab',
        deletes: { deals: 2, activities: 9 },
        keeps: { contacts: 3, deals: 0 },
      },
    })
    const { user } = renderOrganizations()

    await user.click(await screen.findByRole('button', { name: 'Delete Lakeside Cardiac Rehab' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete organization' })
    expect(
      await within(dialog).findByText(
        'Delete Lakeside Cardiac Rehab? This also deletes 2 deals and 9 activities. 3 contacts will be kept, with no organization.',
      ),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
