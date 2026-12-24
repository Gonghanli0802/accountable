import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { crmRailItems } from '../crm/routes'
import { renderWithProviders } from '../test/render'
import { TopBar } from './TopBar'

function renderBar(phone: boolean, route = '/') {
  return renderWithProviders(
    <TopBar
      items={crmRailItems}
      phone={phone}
      search={<button type="button">Search</button>}
      account={<button type="button">NH</button>}
    />,
    { route },
  )
}

describe('TopBar', () => {
  it('has the five sections on a tablet, with their short labels and full names', () => {
    renderBar(false)
    const nav = within(screen.getByRole('navigation', { name: 'Sections' }))
    expect(nav.getByRole('link', { name: 'Accountable home' })).toHaveAttribute('href', '/')
    for (const { label, short, to } of crmRailItems) {
      const link = nav.getByRole('link', { name: label })
      expect(link).toHaveTextContent(short)
      expect(link).toHaveAttribute('href', to)
    }
    expect(screen.queryByRole('button', { name: 'Sections' })).not.toBeInTheDocument()
  })

  it.each(['/deals', '/deals/12'])('marks the current section on a tablet at %s', (route) => {
    renderBar(false, route)
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Deals')
  })

  it('has a menu button and the name on a phone, and no sections', () => {
    renderBar(true)
    expect(screen.getByRole('button', { name: 'Sections' })).toBeInTheDocument()
    expect(screen.getByText('Accountable')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it.each([true, false])('ends with the search, then your initials (phone: %s)', (phone) => {
    renderBar(phone)
    const buttons = screen.getAllByRole('button').map((button) => button.textContent)
    expect(buttons.slice(-2)).toEqual(['Search', 'NH'])
  })
})
