import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Contact } from '../types'
import { Contacts } from './Contacts'

function contact(fields: Partial<Contact> & Pick<Contact, 'id' | 'name'>): Contact {
  return {
    created_at: '2026-01-01T09:00:00',
    updated_at: '2026-01-01T09:00:00',
    organization_id: 1,
    organization_name: 'Lakeside Cardiac Rehab',
    email: `${fields.name.split(' ')[0].toLowerCase()}@example.com`,
    phone: null,
    job_title: null,
    status: 'lead',
    ...fields,
  }
}

const CONTACTS: Contact[] = [
  contact({
    id: 5,
    name: 'Dana Park',
    job_title: 'Program Director',
    phone: '555-0101',
    status: 'qualified',
  }),
  contact({
    id: 6,
    name: 'Ravi Shah',
    organization_id: 2,
    organization_name: 'Summit Health',
    job_title: 'Clinic Manager',
    status: 'customer',
  }),
  contact({
    id: 7,
    name: 'Ana Lopez',
    organization_id: null,
    organization_name: null,
    phone: '555-0199',
    status: 'lead',
  }),
  contact({ id: 8, name: 'Ben Ortiz', job_title: 'Nurse Lead', status: 'lead' }),
]

const renderContacts = () =>
  renderWithProviders(<Contacts />, { route: '/contacts', path: '/contacts' })

function contactNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

/** The status filter's button for a status, and the count it shows. */
function filterButton(label: string) {
  const group = screen.getByRole('group', { name: 'Status' })
  return within(group).getByRole('button', { name: new RegExp(`^${label}`) })
}

describe('Contacts', () => {
  it('shows each contact with links to their page, organization and email', async () => {
    mockApi({ 'GET /contacts': CONTACTS })
    renderContacts()

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    const row = (await screen.findByRole('link', { name: 'Dana Park' })).closest('tr')!
    expect(within(row).getByRole('link', { name: 'Dana Park' })).toHaveAttribute(
      'href',
      '/contacts/5',
    )
    expect(within(row).getByRole('link', { name: 'Lakeside Cardiac Rehab' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(row).getByRole('link', { name: 'dana@example.com' })).toHaveAttribute(
      'href',
      'mailto:dana@example.com',
    )
    expect(row).toHaveTextContent('Program Director')
    expect(row).toHaveTextContent('555-0101')
    expect(row).toHaveTextContent('Qualified')
  })

  it('shows "No organization" where the link was removed', async () => {
    mockApi({ 'GET /contacts': CONTACTS })
    renderContacts()

    const row = (await screen.findByRole('link', { name: 'Ana Lopez' })).closest('tr')!
    expect(row).toHaveTextContent('No organization')
  })

  it('sorts by name first, and by any heading', async () => {
    mockApi({ 'GET /contacts': CONTACTS })
    const { user } = renderContacts()
    await screen.findByRole('link', { name: 'Dana Park' })
    expect(contactNames()).toEqual(['Ana Lopez', 'Ben Ortiz', 'Dana Park', 'Ravi Shah'])

    await user.click(screen.getByRole('button', { name: 'Organization' }))
    expect(contactNames()).toEqual(['Ana Lopez', 'Dana Park', 'Ben Ortiz', 'Ravi Shah'])

    await user.click(screen.getByRole('button', { name: 'Job title' }))
    expect(contactNames()).toEqual(['Ana Lopez', 'Ravi Shah', 'Ben Ortiz', 'Dana Park'])

    await user.click(screen.getByRole('button', { name: 'Phone' }))
    expect(contactNames().slice(2)).toEqual(['Dana Park', 'Ana Lopez'])

    await user.click(screen.getByRole('button', { name: 'Status' }))
    expect(contactNames().slice(2)).toEqual(['Dana Park', 'Ravi Shah'])
  })

  it('filters by status, with a count on each choice', async () => {
    mockApi({ 'GET /contacts': CONTACTS })
    const { user } = renderContacts()
    await screen.findByRole('link', { name: 'Dana Park' })

    expect(filterButton('All')).toHaveTextContent('All4')
    expect(filterButton('Lead')).toHaveTextContent('Lead2')
    expect(filterButton('Qualified')).toHaveTextContent('Qualified1')
    expect(filterButton('Customer')).toHaveTextContent('Customer1')
    expect(filterButton('All')).toHaveAttribute('aria-pressed', 'true')

    await user.click(filterButton('Lead'))
    expect(filterButton('Lead')).toHaveAttribute('aria-pressed', 'true')
    expect(filterButton('All')).toHaveAttribute('aria-pressed', 'false')
    expect(contactNames()).toEqual(['Ana Lopez', 'Ben Ortiz'])

    await user.click(filterButton('All'))
    expect(contactNames()).toHaveLength(4)
  })

  it('searches every listed column, and the filter counts follow the search', async () => {
    mockApi({ 'GET /contacts': CONTACTS })
    const { user } = renderContacts()
    const search = await screen.findByRole('searchbox', { name: 'Search contacts' })

    await user.type(search, 'lakeside')
    expect(contactNames()).toEqual(['Ben Ortiz', 'Dana Park'])
    expect(filterButton('All')).toHaveTextContent('All2')
    expect(filterButton('Lead')).toHaveTextContent('Lead1')
    expect(filterButton('Customer')).toHaveTextContent('Customer0')

    await user.click(filterButton('Qualified'))
    expect(contactNames()).toEqual(['Dana Park'])

    await user.clear(search)
    await user.type(search, '555-0199')
    expect(screen.getByText("No matches for '555-0199'")).toBeInTheDocument()

    await user.click(filterButton('All'))
    expect(contactNames()).toEqual(['Ana Lopez'])

    await user.clear(search)
    await user.type(search, 'RAVI@EXAMPLE')
    expect(contactNames()).toEqual(['Ravi Shah'])

    await user.clear(search)
    await user.type(search, 'nobody')
    expect(screen.getByText("No matches for 'nobody'")).toBeInTheDocument()
  })

  it('shows the empty state without the filter, and its button opens the add form', async () => {
    mockApi({ 'GET /contacts': [], 'GET /organizations': [] })
    const { user } = renderContacts()

    expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Status' })).not.toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Add contact' })
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1])

    const dialog = await screen.findByRole('dialog', { name: 'Add contact' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('')
  })

  it("says it couldn't load when the request fails", async () => {
    mockApi({ 'GET /contacts': reply(500) })
    renderContacts()

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
  })

  it("opens a row's edit form with its values, and closes it", async () => {
    mockApi({ 'GET /contacts': CONTACTS, 'GET /organizations': [] })
    const { user } = renderContacts()

    await user.click(await screen.findByRole('button', { name: 'Edit Dana Park' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Dana Park')
    expect(within(dialog).getByLabelText('Email')).toHaveValue('dana@example.com')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it("opens a row's delete dialog with what the delete keeps, and closes it", async () => {
    mockApi({
      'GET /contacts': CONTACTS,
      'GET /contacts/6/delete-preview': {
        kind: 'contact',
        id: 6,
        name: 'Ravi Shah',
        deletes: { deals: 0, activities: 0 },
        keeps: { contacts: 0, deals: 2 },
      },
    })
    const { user } = renderContacts()

    await user.click(await screen.findByRole('button', { name: 'Delete Ravi Shah' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete contact' })
    expect(
      await within(dialog).findByText(
        'Delete Ravi Shah? 2 deals will be kept, with no main contact.',
      ),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
