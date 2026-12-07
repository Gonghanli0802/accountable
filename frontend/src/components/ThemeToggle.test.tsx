import { afterEach, describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { ThemeToggle } from './ThemeToggle'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

const html = document.documentElement

describe('ThemeToggle', () => {
  it('offers dark mode while the page is light', () => {
    const { getByRole } = renderWithProviders(<ThemeToggle />)
    const button = getByRole('button', { name: 'Switch to dark mode' })
    expect(button).toHaveTextContent('Dark')
    expect(html).not.toHaveAttribute('data-theme', 'dark')
  })

  it('switches the page to dark and back, remembering each choice', async () => {
    const { user, getByRole } = renderWithProviders(<ThemeToggle />)

    await user.click(getByRole('button', { name: 'Switch to dark mode' }))
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')
    const button = getByRole('button', { name: 'Switch to light mode' })
    expect(button).toHaveTextContent('Light')

    await user.click(button)
    expect(html).toHaveAttribute('data-theme', 'light')
    expect(localStorage.getItem('accountable-theme')).toBe('light')
    expect(getByRole('button', { name: 'Switch to dark mode' })).toHaveTextContent('Dark')
  })

  it('works from the keyboard, with Enter and Space', async () => {
    const { user, getByRole } = renderWithProviders(<ThemeToggle />)
    getByRole('button', { name: 'Switch to dark mode' }).focus()

    await user.keyboard('{Enter}')
    expect(html).toHaveAttribute('data-theme', 'dark')

    await user.keyboard(' ')
    expect(html).toHaveAttribute('data-theme', 'light')
  })

  it('starts in dark when the page is already dark', () => {
    html.dataset.theme = 'dark'
    const { getByRole } = renderWithProviders(<ThemeToggle />)
    expect(getByRole('button', { name: 'Switch to light mode' })).toHaveTextContent('Light')
  })

  it('says what it does in its tooltip', async () => {
    const { user, getByRole, findByRole } = renderWithProviders(<ThemeToggle />)
    await user.hover(getByRole('button', { name: 'Switch to dark mode' }))
    expect(await findByRole('tooltip')).toHaveTextContent('Switch to dark mode')
  })
})
