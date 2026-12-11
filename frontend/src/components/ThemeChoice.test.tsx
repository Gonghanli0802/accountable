import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { THEME_KEY, applyTheme } from '../lib/theme'
import { ThemeChoice } from './ThemeChoice'

afterEach(() => {
  applyTheme('light')
})

const group = () => screen.getByRole('radiogroup', { name: 'Theme' })
const radio = (name: string) => within(group()).getByRole('radio', { name })

describe('ThemeChoice', () => {
  it('is a radio group named "Theme" with Light, Dark and System, the current one chosen', () => {
    applyTheme('dark')
    render(<ThemeChoice />)
    expect(
      within(group())
        .getAllByRole('radio')
        .map((r) => r.getAttribute('value')),
    ).toEqual(['light', 'dark', 'system'])
    expect(radio('Dark')).toBeChecked()
    expect(radio('Dark').closest('label')).toHaveClass('on')
    expect(radio('Light').closest('label')).not.toHaveClass('on')
  })

  it('switches the whole app at once when a choice is picked, and remembers it', async () => {
    const user = userEvent.setup()
    render(<ThemeChoice />)
    await user.click(screen.getByText('Dark'))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(radio('Dark')).toBeChecked()
  })

  it('moves and picks with the left and right arrows', async () => {
    const user = userEvent.setup()
    render(<ThemeChoice />)
    radio('Light').focus()
    await user.keyboard('{ArrowRight}')
    expect(radio('Dark')).toBeChecked()
    expect(radio('Dark')).toHaveFocus()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    await user.keyboard('{ArrowRight}')
    expect(radio('System')).toBeChecked()
    expect(localStorage.getItem(THEME_KEY)).toBe('system')
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(radio('Light')).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })
})
