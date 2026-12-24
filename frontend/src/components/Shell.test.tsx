import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { crmRailItems } from '../crm/routes'
import { setWindowWidth } from '../test/layout'
import { renderWithProviders } from '../test/render'
import { PageHeader } from './PageHeader'
import { Shell } from './Shell'

function Page() {
  return (
    <>
      <PageHeader title="Deals" />
      <input aria-label="Notes" />
    </>
  )
}

function renderShell() {
  return renderWithProviders(<p>Home</p>, {
    path: '/',
    route: '/deals',
    routes: [
      {
        element: (
          <Shell
            items={crmRailItems}
            search={<input aria-label="Search" />}
            barSearch={<button type="button">Search on the bar</button>}
            account={<button type="button">NH</button>}
          />
        ),
        children: [{ path: '/deals', element: <Page /> }],
      },
    ],
  })
}

const rail = () => document.querySelector('.rail')
const bar = () => document.querySelector('.top-bar')
const header = () => screen.getByRole('heading', { name: 'Deals' }).closest('header')!

describe('Shell', () => {
  it('has the rail beside the page on a computer, with the tools in the page’s header', () => {
    setWindowWidth(1280)
    renderShell()
    expect(rail()).toBeInTheDocument()
    expect(bar()).not.toBeInTheDocument()
    expect(screen.getByRole('main')).toContainElement(header())
    expect(header()).toContainElement(screen.getByRole('textbox', { name: 'Search' }))
    expect(header()).toContainElement(screen.getByRole('button', { name: 'NH' }))
  })

  it.each([390, 744, 1279])('has the bar at %ipx, with the tools on it', (width) => {
    setWindowWidth(width)
    renderShell()
    expect(rail()).not.toBeInTheDocument()
    expect(bar()).toContainElement(screen.getByRole('button', { name: 'Search on the bar' }))
    expect(bar()).toContainElement(screen.getByRole('button', { name: 'NH' }))
    expect(screen.queryByRole('textbox', { name: 'Search' })).not.toBeInTheDocument()
  })

  it('keeps the page, and what is typed in it, when the layout changes', async () => {
    setWindowWidth(1366)
    const { user } = renderShell()
    const notes = screen.getByRole('textbox', { name: 'Notes' })
    await user.type(notes, 'Call back')
    for (const width of [1024, 390, 1366]) {
      setWindowWidth(width)
      expect(screen.getByRole('textbox', { name: 'Notes' })).toBe(notes)
      expect(notes).toHaveValue('Call back')
    }
  })
})
