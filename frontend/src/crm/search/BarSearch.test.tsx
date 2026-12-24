import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApi } from '../../test/api'
import { setWindowWidth } from '../../test/layout'
import { renderWithProviders } from '../../test/render'
import { BarSearch } from './BarSearch'
import { SEARCH_LABEL, SEARCH_PAUSE_MS } from './HeaderSearch'
import { SearchTextProvider } from './searchText'

const NONE = { total: 0, results: [] }
const LAKESIDE = {
  organizations: { total: 1, results: [{ id: 1, name: 'Lakeside Rehab', industry: null }] },
  contacts: NONE,
  deals: NONE,
}

function Page() {
  return (
    <SearchTextProvider>
      <BarSearch />
      <p data-testid="address">{useLocation().pathname}</p>
      <p>Elsewhere</p>
      <Link to="/deals">Deals</Link>
    </SearchTextProvider>
  )
}

function renderBar(width: number) {
  setWindowWidth(width)
  renderWithProviders(<Page />)
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

const icon = () => screen.queryByRole('button', { name: SEARCH_LABEL })
const box = () => screen.queryByRole('combobox', { name: SEARCH_LABEL })
const cross = () => screen.queryByRole('button', { name: 'Close search' })
const afterThePause = () => act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS))

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  mockApi({ 'GET /search?q=lake': LAKESIDE })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe.each([390, 820])('BarSearch at %ipx', (width) => {
  it('is an icon that opens the box, ready to type in', async () => {
    const user = renderBar(width)
    expect(box()).not.toBeInTheDocument()
    await user.click(icon()!)
    expect(box()).toHaveFocus()
    expect(icon()).not.toBeInTheDocument()
  })

  it('closes and empties with the cross, and the focus goes back to the icon', async () => {
    const user = renderBar(width)
    await user.click(icon()!)
    await user.type(box()!, 'lake')
    await user.click(cross()!)
    expect(box()).not.toBeInTheDocument()
    expect(icon()).toHaveFocus()
    await user.click(icon()!)
    expect(box()).toHaveValue('')
  })

  it('Escape closes the results first, then the box', async () => {
    const user = renderBar(width)
    await user.click(icon()!)
    await user.type(box()!, 'lake')
    await afterThePause()
    expect(await screen.findByRole('listbox')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(box()).toHaveValue('lake')
    await user.keyboard('{Escape}')
    expect(box()).not.toBeInTheDocument()
    expect(icon()).toHaveFocus()
  })

  it('closes and empties on a tap elsewhere on the page', async () => {
    const user = renderBar(width)
    await user.click(icon()!)
    await user.type(box()!, 'lake')
    await user.click(screen.getByText('Elsewhere'))
    expect(box()).not.toBeInTheDocument()
    await user.click(icon()!)
    expect(box()).toHaveValue('')
  })

  it('opens a result, then closes and empties', async () => {
    const user = renderBar(width)
    await user.click(icon()!)
    await user.type(box()!, 'lake')
    await afterThePause()
    await user.click(await screen.findByRole('option', { name: /Lakeside Rehab/ }))
    expect(screen.getByTestId('address')).toHaveTextContent('/organizations/1')
    expect(box()).not.toBeInTheDocument()
    await user.click(icon()!)
    expect(box()).toHaveValue('')
  })

  it('stays open while its text is deleted', async () => {
    const user = renderBar(width)
    await user.click(icon()!)
    await user.type(box()!, 'la{Backspace}{Backspace}')
    expect(box()).toHaveValue('')
    expect(box()).toHaveFocus()
  })
})

describe('BarSearch from 1100px', () => {
  it('is always open, with no icon and no cross, and Escape keeps the text', async () => {
    const user = renderBar(1100)
    expect(icon()).not.toBeInTheDocument()
    await user.type(box()!, 'lake')
    expect(cross()).not.toBeInTheDocument()
    await user.keyboard('{Escape}{Escape}')
    expect(box()).toHaveValue('lake')
    await user.click(screen.getByText('Elsewhere'))
    expect(box()).toHaveValue('lake')
  })

  it('keeps the text, and the box open, when the window gets narrower and wider', async () => {
    const user = renderBar(1180)
    await user.type(box()!, 'lake')
    setWindowWidth(820)
    expect(box()).toHaveValue('lake')
    expect(cross()).toBeInTheDocument()
    setWindowWidth(1180)
    expect(box()).toHaveValue('lake')
    expect(cross()).not.toBeInTheDocument()
  })

  it('goes back to the icon in a narrower window once its text is deleted', async () => {
    const user = renderBar(1180)
    await user.type(box()!, 'la{Backspace}{Backspace}')
    setWindowWidth(820)
    expect(icon()).toBeInTheDocument()
  })
})
