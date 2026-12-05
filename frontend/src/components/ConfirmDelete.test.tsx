import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { ConfirmDelete } from './ConfirmDelete'

type Overrides = Partial<Parameters<typeof ConfirmDelete>[0]>

function renderConfirm(overrides: Overrides = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    title: 'Delete organization?',
    sentence: 'This deletes Acme and 2 deals.',
    buttonLabel: 'Delete organization',
    onConfirm: vi.fn(),
    ...overrides,
  }
  return { ...renderWithProviders(<ConfirmDelete {...props} />), props }
}

describe('ConfirmDelete', () => {
  it('shows the sentence and runs onConfirm from the red button', async () => {
    const { user, getByRole, props } = renderConfirm()
    const dialog = getByRole('dialog', { name: 'Delete organization?' })
    expect(dialog).toHaveTextContent('This deletes Acme and 2 deals.')

    await user.click(getByRole('button', { name: 'Delete organization' }))
    expect(props.onConfirm).toHaveBeenCalledOnce()
  })

  it('closes from Cancel without deleting', async () => {
    const { user, getByRole, props } = renderConfirm()
    await user.click(getByRole('button', { name: 'Cancel' }))
    expect(props.onOpenChange).toHaveBeenCalledWith(false)
    expect(props.onConfirm).not.toHaveBeenCalled()
  })

  it("says it's counting, and can't delete, while the sentence loads", () => {
    const { getByText, getByRole } = renderConfirm({ sentence: null })
    expect(getByText('Counting the linked records…')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Delete organization' })).toBeDisabled()
  })

  it("can't delete twice while a delete is pending", () => {
    const { getByRole } = renderConfirm({ pending: true })
    expect(getByRole('button', { name: 'Delete organization' })).toBeDisabled()
  })

  it('shows an error when the delete fails', () => {
    const { getByRole } = renderConfirm({ error: "Couldn't save." })
    expect(getByRole('alert')).toHaveTextContent("Couldn't save.")
  })

  it('shows no error when there is none', () => {
    const { queryByRole } = renderConfirm({ error: null })
    expect(queryByRole('alert')).not.toBeInTheDocument()
  })
})
