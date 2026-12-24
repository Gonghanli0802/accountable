import { render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { PageHeader } from './PageHeader'

const Header = ({ back }: Pick<ComponentProps<typeof PageHeader>, 'back'>) => (
  <MemoryRouter>
    <PageHeader title="Ward 6" back={back} />
  </MemoryRouter>
)

describe('PageHeader', () => {
  it('shows just the title when that is all it has', () => {
    const { getByRole, queryByRole } = renderWithProviders(<PageHeader title="Deals" />)
    expect(getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
    expect(queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows the subtitle, actions and a link back', async () => {
    const { user, getByRole, getByText, findByText } = renderWithProviders(
      <PageHeader
        title="Acme Care"
        subtitle="A clinic in Leeds"
        back={{ to: '/organizations', label: 'Organizations' }}
        actions={<button type="button">Edit</button>}
      />,
      { route: '/organizations/2', routes: [{ path: '/organizations', element: <p>All orgs</p> }] },
    )
    expect(getByText('A clinic in Leeds')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Edit' })).toBeInTheDocument()

    await user.click(getByRole('link', { name: '← Organizations' }))
    expect(await findByText('All orgs')).toBeInTheDocument()
  })

  it('shows the meta line under the subtitle', () => {
    const { getByText } = renderWithProviders(
      <PageHeader title="Acme Care" subtitle="A clinic" meta={<span>Added by Nina Hart</span>} />,
    )
    const subtitle = getByText('A clinic')
    expect(subtitle.nextElementSibling).toHaveTextContent('Added by Nina Hart')
  })

  it("puts the search box, the page's buttons and the initials on the right, in that order", () => {
    const { getByRole } = renderWithProviders(
      <PageHeader title="Deals" actions={<button type="button">Add deal</button>} />,
      {
        header: {
          search: <input aria-label="Search" />,
          account: <button type="button">NH</button>,
        },
      },
    )
    const tools = getByRole('banner').querySelector('.header-tools')
    expect(
      [...(tools?.querySelectorAll('input, button') ?? [])].map(
        (el) => el.getAttribute('aria-label') ?? el.textContent,
      ),
    ).toEqual(['Search', 'Add deal', 'NH'])
  })

  it('has the tools even on a page without buttons', () => {
    const { getByRole } = renderWithProviders(<PageHeader title="Not found" />, {
      header: { search: <input aria-label="Search" /> },
    })
    expect(getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
  })

  it('marks a record page, whose buttons go under its title on a phone', () => {
    const { getByRole, rerender } = render(<Header back={{ to: '/deals', label: 'Deals' }} />)
    expect(getByRole('banner')).toHaveClass('record-header')
    rerender(<Header />)
    expect(getByRole('banner')).not.toHaveClass('record-header')
  })
})
