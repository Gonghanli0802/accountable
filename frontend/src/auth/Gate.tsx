import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { RouterProvider, type createBrowserRouter } from 'react-router'
import { COULDNT_LOAD, ApiError } from '../lib/api'
import { useMe } from './me'
import { personSignedIn, useSession } from './session'
import { SignIn } from './SignIn'

type Router = ReturnType<typeof createBrowserRouter>

/**
 * Signed out, the sign-in screen takes the app's place at the same address, and nothing asks the
 * API for anything. Signed in, the app opens once the person (and the team's time zone) is known,
 * at the address it was on, so a link opened while signed out leads to its page after signing in.
 */
export function Gate({ router }: { router: Router }) {
  const session = useSession()
  const queryClient = useQueryClient()
  const { onPersonChange } = session
  const signedOutBy = session.status === 'signedOut' ? session.by : null

  // Whenever the person changes (signing out, or someone else signing in from another tab), the
  // page forgets everything it had loaded before anything shows the change, so the next person
  // starts fresh and nothing shows as the last one.
  useEffect(() => onPersonChange(() => queryClient.clear()), [onPersonChange, queryClient])

  useEffect(() => {
    if (signedOutBy === 'signOut') void router.navigate('/')
  }, [signedOutBy, router])

  if (session.status === 'starting') return null
  if (session.status === 'signedOut') return <SignIn />
  // A new person gets the app afresh, open forms included, so nothing typed saves as them.
  return <SignedIn key={personSignedIn(session)} router={router} />
}

function SignedIn({ router }: { router: Router }) {
  const me = useMe()
  if (me.isPending) return null
  if (me.isError)
    return me.error instanceof ApiError && me.error.isSignedOut ? null : (
      <div className="form-error page-error" role="alert">
        {COULDNT_LOAD}
      </div>
    )
  return <RouterProvider router={router} />
}
