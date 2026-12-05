import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/render'
import { RowActions } from './RowActions'

describe('RowActions', () => {
  it('has labelled edit and delete buttons that call back', async () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    const { user } = renderWithProviders(
      <RowActions name="Summit Health" onEdit={onEdit} onDelete={onDelete} />,
    )

    await user.click(screen.getByRole('button', { name: 'Edit Summit Health' }))
    expect(onEdit).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Delete Summit Health' }))
    expect(onDelete).toHaveBeenCalled()
  })

  it('leaves out the delete button when there is nothing to call', () => {
    renderWithProviders(<RowActions name="Summit Health" onEdit={() => {}} />)

    expect(screen.getByRole('button', { name: 'Edit Summit Health' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
  })
})
