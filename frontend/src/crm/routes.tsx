import { Building2, DollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import type { RouteObject } from 'react-router'
import type { RailItem } from '../components/Rail'
import { Dashboard } from './dashboard/Dashboard'
import { Contact } from './pages/Contact'
import { Contacts } from './pages/Contacts'
import { Deal } from './pages/Deal'
import { Deals } from './pages/Deals'
import { Organization } from './pages/Organization'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pipeline/Pipeline'

export const crmRailItems: RailItem[] = [
  { to: '/', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', short: 'Orgs', icon: Building2 },
  { to: '/contacts', label: 'Contacts', short: 'Contacts', icon: Users },
  { to: '/deals', label: 'Deals', short: 'Deals', icon: DollarSign },
  { to: '/pipeline', label: 'Pipeline', short: 'Pipeline', icon: SquareKanban },
]

export const crmRoutes: RouteObject[] = [
  { index: true, element: <Dashboard /> },
  { path: 'organizations', element: <Organizations /> },
  { path: 'organizations/:id', element: <Organization /> },
  { path: 'contacts', element: <Contacts /> },
  { path: 'contacts/:id', element: <Contact /> },
  { path: 'deals', element: <Deals /> },
  { path: 'deals/:id', element: <Deal /> },
  { path: 'pipeline', element: <Pipeline /> },
]
