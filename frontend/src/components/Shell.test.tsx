import * as Tooltip from '@radix-ui/react-tooltip'
import { render, screen } from '@testing-library/react'
import { LayoutDashboard } from 'lucide-react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, it } from 'vitest'
import { PageHeader } from './PageHeader'
import { Shell } from './Shell'

it('shows the rail beside the page for the address', () => {
  const items = [{ to: '/', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard }]
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <Shell items={items} />,
        children: [{ path: 'deals', element: <h1>Deals</h1> }],
      },
    ],
    { initialEntries: ['/deals'] },
  )
  render(
    <Tooltip.Provider>
      <RouterProvider router={router} />
    </Tooltip.Provider>,
  )
  expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { name: 'Deals' }))
})

it("puts the search box in every page's header row", () => {
  const items = [{ to: '/', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard }]
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <Shell items={items} search={<input aria-label="Search" />} />,
        children: [{ path: '*', element: <PageHeader title="Not found" /> }],
      },
    ],
    { initialEntries: ['/nowhere'] },
  )
  render(
    <Tooltip.Provider>
      <RouterProvider router={router} />
    </Tooltip.Provider>,
  )
  const header = screen.getByRole('heading', { name: 'Not found' }).closest('header')!
  expect(header).toContainElement(screen.getByRole('textbox', { name: 'Search' }))
})
