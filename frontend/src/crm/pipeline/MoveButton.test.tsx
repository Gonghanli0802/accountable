import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeDeal } from '../../test/deals'
import { renderWithProviders } from '../../test/render'
import { DealCard } from './DealCard'
import { MoveButton } from './MoveButton'

const deal = makeDeal({ id: 7, name: 'Balance license', stage: 'demo' })
const button = () => screen.getByRole('button', { name: 'Move Balance license' })
const list = () => screen.queryByRole('dialog', { name: 'Move Balance license' })

function renderButton() {
  const onMove = vi.fn()
  return { ...renderWithProviders(<MoveButton deal={deal} onMove={onMove} />), onMove }
}

describe('MoveButton', () => {
  it('lists the eight stages in order, and the deal’s own can’t be picked', async () => {
    const { user, onMove } = renderButton()
    expect(button()).toHaveTextContent('Move')
    await user.click(button())
    expect(list()).toHaveTextContent('Pick a stage. It goes to the top.')
    const stages = within(list()!).getAllByRole('button')
    expect(stages.map((stage) => stage.textContent)).toEqual([
      'Intro Call',
      'Follow-up Intro Call',
      'DemoHere now',
      'Pilot Planning & Pricing',
      'Pilot & Results',
      'Procurement & Contracting',
      'Won',
      'Lost',
    ])
    expect(stages[2]).toBeDisabled()
    await user.click(stages[2])
    expect(onMove).not.toHaveBeenCalled()
  })

  it('moves to the stage picked, and closes', async () => {
    const { user, onMove } = renderButton()
    await user.click(button())
    await user.click(screen.getByRole('button', { name: 'Won' }))
    expect(onMove).toHaveBeenCalledExactlyOnceWith('won')
    expect(list()).not.toBeInTheDocument()
  })

  it('works with the keyboard, and Escape moves nothing', async () => {
    const { user, onMove } = renderButton()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Intro Call' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(list()).not.toBeInTheDocument()
    expect(button()).toHaveFocus()
    expect(onMove).not.toHaveBeenCalled()
  })

  it('never opens the deal, and is beside the card’s own button, not inside it', async () => {
    const { user, router } = renderWithProviders(
      <DealCard deal={deal} today="2026-12-05" onMove={() => {}} />,
      { route: '/pipeline' },
    )
    const card = screen.getByRole('button', { name: /^Balance license/ })
    expect(card).not.toContainElement(button())
    await user.click(button())
    expect(list()).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pipeline')
  })

  it.each([
    ['right', { left: 40, right: 280 }],
    ['left', { left: 700, right: 940 }],
    ['bottom', { left: 280, right: 744 }],
  ])('opens at the %s, where there’s room', async (side, { left, right }) => {
    const { user } = renderButton()
    // jsdom lays nothing out, so the window's own size has to be given too.
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(window.innerWidth)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(window.innerHeight)
    vi.spyOn(button(), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(left, 100, right - left, 40),
    )
    await user.click(button())
    expect(list()).toHaveAttribute('data-side', side)
    vi.restoreAllMocks()
  })
})
