import { Building2, LayoutDashboard } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Rail, type RailItem } from './Rail'

const items: RailItem[] = [
  { to: '/', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', short: 'Orgs', icon: Building2 },
]

function renderRail(route: string) {
  return renderWithProviders(<Rail items={items} />, { route })
}

describe('Rail', () => {
  it('links to each section and home', () => {
    const { getByRole } = renderRail('/')
    const nav = getByRole('navigation', { name: 'Sections' })
    expect(nav).toBeInTheDocument()
    expect(getByRole('link', { name: 'Accountable home' })).toHaveAttribute('href', '/')
    expect(getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/')
    expect(getByRole('link', { name: 'Organizations' })).toHaveAttribute('href', '/organizations')
  })

  it('marks the dashboard as current only on the dashboard', () => {
    const { getByRole } = renderRail('/')
    expect(getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(getByRole('link', { name: 'Organizations' })).not.toHaveAttribute('aria-current')
  })

  it("keeps a section current on its records' pages", () => {
    const { getByRole } = renderRail('/organizations/12')
    expect(getByRole('link', { name: 'Organizations' })).toHaveAttribute('aria-current', 'page')
    expect(getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it('ends with the light and dark toggle, which is never the current section', () => {
    const { getByRole } = renderRail('/')
    const nav = getByRole('navigation', { name: 'Sections' })
    const toggle = getByRole('button', { name: 'Switch to dark mode' })
    expect(nav.lastElementChild).toBe(toggle)
    expect(toggle).not.toHaveAttribute('aria-current')
    expect(toggle).not.toHaveClass('active')
  })

  it('shows the full section name as a tooltip', async () => {
    const { user, getByRole, findByRole } = renderRail('/')
    await user.hover(getByRole('link', { name: 'Organizations' }))
    expect(await findByRole('tooltip')).toHaveTextContent('Organizations')
  })
})
