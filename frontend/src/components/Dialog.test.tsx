import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Dialog } from './Dialog'

describe('Dialog', () => {
  it('shows nothing while closed', () => {
    const { queryByRole } = renderWithProviders(
      <Dialog open={false} onOpenChange={() => {}} title="Add deal">
        <p>Body</p>
      </Dialog>,
    )
    expect(queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows its title, description and contents while open', () => {
    const { getByRole } = renderWithProviders(
      <Dialog open onOpenChange={() => {}} title="Add deal" description="A new deal to track">
        <p>Body</p>
      </Dialog>,
    )
    const dialog = getByRole('dialog', { name: 'Add deal' })
    expect(dialog).toHaveAccessibleDescription('A new deal to track')
    expect(dialog).toHaveTextContent('Body')
  })

  it('is described by its title when it has no description', () => {
    const { getByRole } = renderWithProviders(
      <Dialog open onOpenChange={() => {}} title="Add deal">
        <p>Body</p>
      </Dialog>,
    )
    expect(getByRole('dialog', { name: 'Add deal' })).toHaveAccessibleDescription('Add deal')
  })

  it('closes with the Close button', async () => {
    const onOpenChange = vi.fn()
    const { user, getByRole } = renderWithProviders(
      <Dialog open onOpenChange={onOpenChange} title="Add deal">
        <p>Body</p>
      </Dialog>,
    )
    await user.click(getByRole('button', { name: 'Close' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('closes with Escape', async () => {
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <Dialog open={open} onOpenChange={setOpen} title="Add deal">
          <input aria-label="Name" />
        </Dialog>
      )
    }
    const { user, queryByRole, getByLabelText } = renderWithProviders(<Harness />)
    expect(getByLabelText('Name')).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('puts focus on the element marked data-autofocus', () => {
    const { getByLabelText } = renderWithProviders(
      <Dialog open onOpenChange={() => {}} title="Add deal">
        <input aria-label="First" />
        <input aria-label="Name" data-autofocus />
      </Dialog>,
    )
    expect(getByLabelText('Name')).toHaveFocus()
  })

  it('puts focus on the first focusable element when none is marked', () => {
    const { getByLabelText } = renderWithProviders(
      <Dialog open onOpenChange={() => {}} title="Add deal">
        <input aria-label="First" />
        <input aria-label="Name" />
      </Dialog>,
    )
    expect(getByLabelText('First')).toHaveFocus()
  })
})
