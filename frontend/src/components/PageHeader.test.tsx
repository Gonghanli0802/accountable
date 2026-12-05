import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { PageHeader } from './PageHeader'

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
})
