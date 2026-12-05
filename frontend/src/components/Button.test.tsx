import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Button, IconButton } from './Button'

describe('Button', () => {
  it('shows its label and icon, and runs onClick when clicked', async () => {
    const onClick = vi.fn()
    const { user, getByRole, getByTestId } = renderWithProviders(
      <Button variant="primary" icon={<svg data-testid="plus" />} onClick={onClick}>
        Add deal
      </Button>,
    )
    expect(getByTestId('plus')).toBeInTheDocument()
    await user.click(getByRole('button', { name: 'Add deal' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("doesn't submit the form it sits in unless it is a submit button", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const { user, getByRole, container } = renderWithProviders(
      <form>
        <Button className="extra">Cancel</Button>
        <Button type="submit">Save</Button>
      </form>,
    )
    container.querySelector('form')?.addEventListener('submit', onSubmit)

    await user.click(getByRole('button', { name: 'Cancel' }))
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('can be disabled', async () => {
    const onClick = vi.fn()
    const { user, getByRole } = renderWithProviders(
      <Button disabled onClick={onClick}>
        Delete
      </Button>,
    )
    expect(getByRole('button', { name: 'Delete' })).toBeDisabled()
    await user.click(getByRole('button', { name: 'Delete' }))
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('IconButton', () => {
  it('is named by its label, and shows it as a tooltip on hover', async () => {
    const onClick = vi.fn()
    const { user, getByRole, findByRole } = renderWithProviders(
      <IconButton label="Edit deal" icon={<svg />} className="extra" onClick={onClick} />,
    )
    const button = getByRole('button', { name: 'Edit deal' })

    await user.hover(button)
    expect(await findByRole('tooltip')).toHaveTextContent('Edit deal')

    await user.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("doesn't submit the form it sits in", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const { user, getByRole, container } = renderWithProviders(
      <form>
        <IconButton label="Close" icon={<svg />} />
      </form>,
    )
    container.querySelector('form')?.addEventListener('submit', onSubmit)
    await user.click(getByRole('button', { name: 'Close' }))
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
