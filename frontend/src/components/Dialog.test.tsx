import { act } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { setVisibleArea } from '../test/visibleArea'
import { Dialog } from './Dialog'

afterEach(() => {
  vi.unstubAllGlobals()
})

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

  it('fits the space the keyboard leaves, with the field being typed in on show', () => {
    const show = setVisibleArea({ top: 0, height: 844 })
    const { getByRole, getByLabelText } = renderWithProviders(
      <Dialog open onOpenChange={() => {}} title="Add deal">
        <input aria-label="Name" />
      </Dialog>,
    )
    const scrollIntoView = vi.spyOn(getByLabelText('Name'), 'scrollIntoView')
    act(() => show({ top: 40, height: 460 }))
    const dialog = getByRole('dialog')
    expect(dialog.style.getPropertyValue('--visible-top')).toBe('40px')
    expect(dialog.style.getPropertyValue('--visible-height')).toBe('460px')
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('brings a field that gets the focus out from behind the title and the buttons', () => {
    const { getByLabelText, getByRole } = renderWithProviders(
      <Dialog open onOpenChange={() => {}} title="Add deal">
        <div className="field">
          <input aria-label="Name" />
        </div>
        <button type="button">Save</button>
      </Dialog>,
    )
    const field = vi.spyOn(getByLabelText('Name'), 'scrollIntoView')
    const save = vi.spyOn(getByRole('button', { name: 'Save' }), 'scrollIntoView')
    act(() => getByRole('button', { name: 'Save' }).focus())
    act(() => getByLabelText('Name').focus())
    expect(field).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' })
    expect(save).not.toHaveBeenCalled()
  })

  it('follows the keyboard only while it is open', () => {
    const show = setVisibleArea({ top: 0, height: 844 })
    const dialog = (open: boolean) => (
      <Dialog open={open} onOpenChange={() => {}} title="Add deal">
        <p>Body</p>
      </Dialog>
    )
    const { unmount } = renderWithProviders(dialog(false))
    expect(show.listeners()).toBe(0)
    unmount()
    const opened = renderWithProviders(dialog(true))
    expect(show.listeners()).toBeGreaterThan(0)
    opened.unmount()
    expect(show.listeners()).toBe(0)
  })
})
