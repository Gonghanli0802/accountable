import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { crmRailItems } from '../crm/routes'
import { renderWithProviders } from '../test/render'
import { setWindowWidth } from '../test/layout'
import { useLayout } from '../lib/layout'
import { SectionsMenu } from './SectionsMenu'
import { TopBar } from './TopBar'

const trigger = () => screen.getByRole('button', { name: 'Sections' })
const menu = () => screen.queryByRole('dialog', { name: 'Sections' })

function renderMenu(route = '/') {
  return renderWithProviders(<SectionsMenu items={crmRailItems} />, { route })
}

describe('SectionsMenu', () => {
  it('opens with the five full names, and the current one marked, on its record pages too', async () => {
    const { user } = renderMenu('/organizations/12')
    expect(menu()).not.toBeInTheDocument()
    await user.click(trigger())
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Dashboard',
      'Organizations',
      'Contacts',
      'Deals',
      'Pipeline',
    ])
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Organizations')
  })

  it('goes to the section picked, and closes', async () => {
    const { user, router } = renderMenu()
    await user.click(trigger())
    await user.click(screen.getByRole('link', { name: 'Pipeline' }))
    expect(router.state.location.pathname).toBe('/pipeline')
    expect(menu()).not.toBeInTheDocument()
  })

  it.each([
    ['the cross', 'Close'],
    ['Escape', null],
  ])('closes with %s, goes nowhere, and gives the focus back', async (_, button) => {
    const { user, router } = renderMenu('/deals')
    await user.click(trigger())
    if (button) await user.click(screen.getByRole('button', { name: button }))
    else await user.keyboard('{Escape}')
    expect(menu()).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/deals')
    expect(trigger()).toHaveFocus()
  })

  it('keeps the focus inside while it is open', async () => {
    const { user } = renderMenu()
    await user.click(trigger())
    for (let i = 0; i < 8; i += 1) {
      await user.tab()
      expect(menu()).toContainElement(document.activeElement as HTMLElement)
    }
  })

  it('closes by itself when the window is wide enough for the tablet layout', async () => {
    function Bar() {
      return <TopBar items={crmRailItems} phone={useLayout() === 'phone'} />
    }
    setWindowWidth(743)
    const { user } = renderWithProviders(<Bar />)
    await user.click(trigger())
    expect(menu()).toBeInTheDocument()
    setWindowWidth(744)
    expect(menu()).not.toBeInTheDocument()
    setWindowWidth(743)
    expect(menu()).not.toBeInTheDocument()
  })
})
