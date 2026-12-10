import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { readConfig } from './config'
import { COULDNT_SIGN_IN, SignInError, useSession } from './session'

const signInSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email'),
  password: z.string().min(1, 'Enter your password'),
})

type SignInValues = z.infer<typeof signInSchema>

/** In local mode, the made-up teammates anyone can sign in as. None of them is a real account. */
const TEAMMATES = [
  { name: 'Nina Hart', email: 'nina@example.com' },
  { name: 'Sam Okoro', email: 'sam@example.com' },
  { name: 'casey', email: 'casey@example.com' },
]

function Teammates() {
  return (
    <p className="sign-in-local">
      Local mode: sign in as{' '}
      {TEAMMATES.map((teammate, i) => (
        <span key={teammate.email}>
          <b>{teammate.name}</b> <code>{teammate.email}</code>
          {i < TEAMMATES.length - 1 ? ', ' : ''}
        </span>
      ))}
      , with the password <code>sample-password</code>.
    </p>
  )
}

/** The sign-in screen, in place of the app: no rail and no page header. */
export function SignIn({ localMode = readConfig() === null }: { localMode?: boolean }) {
  const { signIn } = useSession()
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  useEffect(() => form.setFocus('email'), [form])

  const submit = form.handleSubmit(async ({ email, password }) => {
    try {
      await signIn(email, password)
    } catch (error) {
      const message = error instanceof SignInError ? error.message : COULDNT_SIGN_IN
      form.setError('root.server', { type: 'server', message })
    }
  })

  return (
    <div className="sign-in">
      <div className="sign-in-side">
        <div className="sign-in-word">
          <span className="sign-in-mark" aria-hidden="true">
            A
          </span>
          Accountable
        </div>
        <p className="sign-in-line">Every customer, deal and follow-up, in one place.</p>
        <p className="sign-in-foot">The sales CRM for our team</p>
      </div>
      <main className="sign-in-main">
        <form
          className="sign-in-panel"
          onSubmit={submit}
          noValidate
          aria-labelledby="sign-in-title"
        >
          <h1 id="sign-in-title">Sign in</h1>
          <Field id="sign-in-email" label="Email" error={errors.email?.message}>
            <input
              className="input"
              type="email"
              autoComplete="username"
              {...form.register('email')}
            />
          </Field>
          <Field id="sign-in-password" label="Password" error={errors.password?.message}>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              {...form.register('password')}
            />
          </Field>
          {errors.root?.server && (
            <div className="form-error" role="alert">
              {errors.root.server.message}
            </div>
          )}
          <Button variant="primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
          <p className="sign-in-help">
            No account, or forgot your password? Ask whoever set up Accountable for your team.
          </p>
        </form>
        {localMode && <Teammates />}
      </main>
    </div>
  )
}
