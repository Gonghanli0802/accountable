import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  it('shows its message and action', () => {
    const { getByText, getByRole } = renderWithProviders(
      <EmptyState
        message="No organizations yet"
        action={<button type="button">Add organization</button>}
      />,
    )
    expect(getByText('No organizations yet')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Add organization' })).toBeInTheDocument()
  })

  it('shows just the message when there is no action', () => {
    const { getByText, queryByRole } = renderWithProviders(<EmptyState message="Nothing here" />)
    expect(getByText('Nothing here')).toBeInTheDocument()
    expect(queryByRole('button')).not.toBeInTheDocument()
  })
})
