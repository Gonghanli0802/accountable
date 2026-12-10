// Renders a component the way the app does: signed in, with React Query, a router, tooltips and toasts.
import * as Tooltip from '@radix-ui/react-tooltip'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { Toaster } from 'sonner'
import { meKey, type Me } from '../auth/me'
import { SessionProvider } from '../auth/session'
import { HeaderTools, type HeaderToolsValue } from '../components/PageHeader'
import { connectSession } from '../lib/api'
import { NINA, fakeSession } from './session'

type Options = {
  /** The address to start at, such as `/deals/3`. */
  route?: string
  /** The route pattern the element sits at, such as `/deals/:id`, so `useParams` works. */
  path?: string
  /** Other routes to render beside it, such as a page a link leads to. */
  routes?: RouteObject[]
  /** Who is signed in. Nina Hart unless a test says otherwise. */
  person?: Me
  /** What fills the header row's search and account slots. */
  header?: HeaderToolsValue
}

export function renderWithProviders(ui: ReactElement, options: Options = {}) {
  const { route = '/', path = '*', routes = [], person = NINA, header = {} } = options
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
  queryClient.setQueryData(meKey, person)
  const { session, backend } = fakeSession()
  connectSession(session)
  const router = createMemoryRouter([{ path, element: ui }, ...routes], {
    initialEntries: [route],
  })
  const user = userEvent.setup()
  const result = render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider session={session}>
        <HeaderTools.Provider value={header}>
          <Tooltip.Provider delayDuration={0}>
            <RouterProvider router={router} />
            <Toaster />
          </Tooltip.Provider>
        </HeaderTools.Provider>
      </SessionProvider>
    </QueryClientProvider>,
  )
  return { ...result, user, router, queryClient, session, backend }
}
