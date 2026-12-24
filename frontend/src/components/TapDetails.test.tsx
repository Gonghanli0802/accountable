import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { TapDetails } from './TapDetails'

function renderDetails() {
  const onClick = vi.fn()
  const view = renderWithProviders(
    <>
      <TapDetails label="Demo in full" details="$12,400 USD" onClick={onClick}>
        <button type="button">$12.4k USD</button>
      </TapDetails>
      <TapDetails label="Won in full" details="$98,765 USD">
        <p>$98.8k USD</p>
      </TapDetails>
      <p>Elsewhere</p>
    </>,
  )
  const tap = (target: HTMLElement) => view.user.pointer({ keys: '[TouchA]', target })
  return { ...view, onClick, tap }
}

const short = () => screen.getByRole('button', { name: '$12.4k USD' })
const details = () => screen.queryByRole('dialog', { name: 'Demo in full' })

describe('TapDetails', () => {
  it('opens on a tap, in place of the click, and closes on a second one', async () => {
    const { tap, onClick } = renderDetails()
    await tap(short())
    expect(details()).toHaveTextContent('$12,400 USD')
    expect(onClick).not.toHaveBeenCalled()
    await tap(short())
    expect(details()).not.toBeInTheDocument()
  })

  it('never opens with a mouse or the keyboard, which do what the click does', async () => {
    const { user, tap, onClick } = renderDetails()
    await user.click(short())
    expect(onClick).toHaveBeenCalledTimes(1)
    // Enter after a tap is still Enter.
    await tap(short())
    await tap(short())
    short().focus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(2)
    expect(details()).not.toBeInTheDocument()
  })

  it('closes on a tap elsewhere, and when another one opens', async () => {
    const { tap } = renderDetails()
    await tap(short())
    await tap(screen.getByText('Elsewhere'))
    expect(details()).not.toBeInTheDocument()

    await tap(short())
    await tap(screen.getByText('$98.8k USD'))
    expect(details()).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Won in full' })).toHaveTextContent('$98,765 USD')
  })

  it('closes on Escape, with the focus back where it was opened from', async () => {
    const { user, tap } = renderDetails()
    await tap(short())
    await user.keyboard('{Escape}')
    expect(details()).not.toBeInTheDocument()
    expect(short()).toHaveFocus()
  })
})
