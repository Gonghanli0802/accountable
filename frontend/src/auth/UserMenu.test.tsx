import { screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PageHeader } from '../components/PageHeader'
import { applyTheme } from '../lib/theme'
import { renderWithProviders } from '../test/render'
import { NINA } from '../test/session'
import { UserMenu } from './UserMenu'

afterEach(() => {
  applyTheme('light')
})

function renderMenu(person = NINA) {
  return renderWithProviders(
    <>
      <PageHeader title="Deals" actions={<button type="button">Add deal</button>} />
      <p>Elsewhere on the page</p>
    </>,
    { person, header: { account: <UserMenu /> } },
  )
}

const button = (name = 'Nina Hart') => screen.getByRole('button', { name: `Menu for ${name}` })
const menu = () => screen.queryByRole('dialog', { name: 'Your menu' })

describe('UserMenu', () => {
  it('shows your initials at the end of the header row, labelled with your name', async () => {
    const { user } = renderMenu()
    expect(button()).toHaveTextContent(/^NH$/)
    const tools = button().closest('.header-tools')!
    expect(tools.lastElementChild).toBe(button())

    await user.hover(button())
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Nina Hart')
  })

  it('opens with a click and shows your name and email, the theme and "Sign out"', async () => {
    const { user } = renderMenu()
    await user.click(button())
    const opened = menu()!
    expect(opened).toHaveTextContent('NHNina Hartnina@example.com')
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(button()).toHaveAttribute('aria-expanded', 'true')
    // The focus starts on the theme that's chosen.
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus()
  })

  it.each(['{Enter}', ' ', '{ArrowDown}'])('opens with %s on the button', async (key) => {
    const { user } = renderMenu()
    button().focus()
    await user.keyboard(key)
    expect(menu()).toBeInTheDocument()
  })

  it('closes on Escape and puts the focus back on the button', async () => {
    const { user } = renderMenu()
    await user.click(button())
    await user.keyboard('{Escape}')
    expect(menu()).not.toBeInTheDocument()
    expect(button()).toHaveFocus()
  })

  it('closes on a click outside', async () => {
    const { user } = renderMenu()
    await user.click(button())
    await user.click(screen.getByText('Elsewhere on the page'))
    await waitFor(() => expect(menu()).not.toBeInTheDocument())
  })

  it('stays open after picking a theme', async () => {
    const { user } = renderMenu()
    await user.click(button())
    await user.click(screen.getByText('Dark'))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(menu()).toBeInTheDocument()
  })

  it('cuts a long name short, with the full name in a tooltip', async () => {
    const name = 'Maria Fernanda de los Santos Villanueva-Echeverría'
    const { user } = renderMenu({ ...NINA, name, initials: 'MV' })
    await user.click(button(name))
    const shown = screen.getByText(name, { selector: '.menu-name' })
    await user.hover(shown)
    expect(await screen.findByRole('tooltip', { name })).toBeInTheDocument()
  })

  it('signs out at once', async () => {
    const { user, session } = renderMenu()
    await user.click(button())
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(session.getState()).toEqual({ status: 'signedOut', token: null, by: 'signOut' })
  })
})
