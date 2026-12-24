import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/500.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-sans/700.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import './styles/tokens.css'
import './styles/global.css'
import './styles/people.css'
import './styles/sign-in.css'
import './styles/top-bar.css'
import './styles/small-screens.css'

import * as Tooltip from '@radix-ui/react-tooltip'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import { routes } from './App'
import { Gate } from './auth/Gate'
import { SessionProvider, SessionStore, chooseBackend } from './auth/session'
import { connectSession } from './lib/api'
import { applyTheme, storedTheme } from './lib/theme'

// Pages fetch their data again each time they open and each time their tab comes back into
// focus, so teammates' changes show without a refresh (decision 23).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: true, staleTime: 0 },
    mutations: { retry: false },
  },
})

const router = createBrowserRouter(routes)

const session = new SessionStore(chooseBackend())
connectSession(session)

// index.html's inline script already did this before the first frame. Doing it again keeps
// the chosen mode (with a flash) if a content security policy ever blocks inline scripts.
applyTheme(storedTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={300}>
        <SessionProvider session={session}>
          <Gate router={router} />
        </SessionProvider>
        <Toaster position="bottom-right" duration={4000} toastOptions={{ className: 'toast' }} />
      </Tooltip.Provider>
    </QueryClientProvider>
  </StrictMode>,
)
