import { Link, type RouteObject } from 'react-router'
import { UserMenu } from './auth/UserMenu'
import { PageHeader } from './components/PageHeader'
import { Shell } from './components/Shell'
import { crmRailItems, crmRoutes } from './crm/routes'
import { HeaderSearch } from './crm/search/HeaderSearch'

function NotFound() {
  return (
    <>
      <PageHeader title="Not found" subtitle="There's no page at this address." />
      <Link to="/">Back to the dashboard</Link>
    </>
  )
}

/** The shell around every area's routes. A later area adds its routes and rail items here. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Shell items={crmRailItems} search={<HeaderSearch />} account={<UserMenu />} />,
    children: [...crmRoutes, { path: '*', element: <NotFound /> }],
  },
]
