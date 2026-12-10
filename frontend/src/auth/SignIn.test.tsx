import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fakeSession, wrongPassword } from '../test/session'
import { COULDNT_SIGN_IN, SessionProvider, TOO_MANY_TRIES, SignInError } from './session'
import { SignIn } from './SignIn'

function renderSignIn({
  localMode = true,
  signIn = async () => 'nina-token',
}: {
  localMode?: boolean
  signIn?: (email: string, password: string) => Promise<string>
} = {}) {
  const signInMock = vi.fn(signIn)
  const { session } = fakeSession({ token: null, signIn: signInMock })
  render(
    <SessionProvider session={session}>
      <SignIn localMode={localMode} />
    </SessionProvider>,
  )
  return { user: userEvent.setup(), signIn: signInMock, session }
}

const email = () => screen.getByLabelText('Email')
const password = () => screen.getByLabelText('Password')
const button = () => screen.getByRole('button', { name: /Sign(ing)? in/ })

describe('SignIn', () => {
  it("has the spec's wording, with the email field ready to type in", async () => {
    renderSignIn({ localMode: false })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(
      screen.getByText('Every customer, deal and follow-up, in one place.'),
    ).toBeInTheDocument()
    expect(screen.getByText('The sales CRM for our team')).toBeInTheDocument()
    expect(
      screen.getByText(
        'No account, or forgot your password? Ask whoever set up Accountable for your team.',
      ),
    ).toBeInTheDocument()
    expect(button()).toHaveTextContent('Sign in')
    await waitFor(() => expect(email()).toHaveFocus())
    expect(email()).toHaveAttribute('autocomplete', 'username')
    expect(password()).toHaveAttribute('type', 'password')
    // No rail and no page header.
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })

  it('asks for an email and a password', async () => {
    const { user, signIn } = renderSignIn()
    await user.click(button())
    expect(await screen.findByText('Enter your email')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(email()).toHaveAttribute('aria-invalid', 'true')
    expect(signIn).not.toHaveBeenCalled()
  })

  it('signs in with Enter, showing "Signing in…" with the button disabled while it waits', async () => {
    let finish!: (token: string) => void
    const { user, signIn, session } = renderSignIn({
      signIn: () => new Promise((resolve) => (finish = resolve)),
    })
    await user.type(email(), ' nina@example.com ')
    await user.type(password(), 'sample-password{Enter}')

    expect(await screen.findByRole('button', { name: 'Signing in…' })).toBeDisabled()
    expect(signIn).toHaveBeenCalledWith('nina@example.com', 'sample-password')
    finish('nina-token')
    await waitFor(() => expect(session.getState().status).toBe('signedIn'))
  })

  it.each([
    ['a wrong password', wrongPassword, 'Wrong email or password'],
    [
      'too many tries',
      async (): Promise<string> => {
        throw new SignInError(TOO_MANY_TRIES)
      },
      TOO_MANY_TRIES,
    ],
    [
      'a failure it has no message for',
      async (): Promise<string> => {
        throw new Error('boom')
      },
      COULDNT_SIGN_IN,
    ],
  ])('shows %s on the form and keeps what was typed', async (_what, signIn, message) => {
    const { user } = renderSignIn({ signIn })
    await user.type(email(), 'nina@example.com')
    await user.type(password(), 'not-it')
    await user.click(button())

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(email()).toHaveValue('nina@example.com')
    expect(password()).toHaveValue('not-it')
    expect(button()).toBeEnabled()
  })

  it('lists the made-up teammates in local mode', () => {
    renderSignIn({ localMode: true })
    const line = screen.getByText(/Local mode: sign in as/)
    expect(line).toHaveTextContent(
      'Local mode: sign in as Nina Hart nina@example.com, Sam Okoro sam@example.com, casey casey@example.com, with the password sample-password.',
    )
  })

  it('lists no teammates in Supabase mode', () => {
    renderSignIn({ localMode: false })
    expect(screen.queryByText(/Local mode/)).not.toBeInTheDocument()
    expect(screen.queryByText(/sample-password/)).not.toBeInTheDocument()
  })
})
