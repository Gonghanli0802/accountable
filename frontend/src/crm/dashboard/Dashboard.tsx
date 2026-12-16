import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import * as clock from '../../lib/clock'
import { formatLongDate, greeting, hourOf, todayISO } from '../../lib/dates'
import { DealForm } from '../forms/DealForm'
import { OrganizationForm } from '../forms/OrganizationForm'
import { monthRows } from '../months'
import { LoadError, Loading } from '../pages/common'
import { useDashboard } from '../queries'
import { Figures } from './Figures'
import { FollowUps } from './FollowUps'
import { Funnel } from './Funnel'
import { RecentActivity } from './RecentActivity'
import { RevenueChart } from './RevenueChart'
import { WonLostChart } from './WonLostChart'

/** The landing page: everything comes from one request, fetched again each time the page opens. */
export function Dashboard() {
  const dashboard = useDashboard()
  const [addingDeal, setAddingDeal] = useState(false)
  const [addingOrg, setAddingOrg] = useState(false)
  const now = clock.now()

  const data = dashboard.data
  const isEmpty =
    data !== undefined &&
    data.recent.length === 0 &&
    data.figures.open_deal_count === 0 &&
    data.funnel.every((row) => row.reached === 0)

  return (
    <>
      <PageHeader
        title={greeting(hourOf(now))}
        subtitle={formatLongDate(todayISO(now))}
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAddingDeal(true)}>
            Add deal
          </Button>
        }
      />
      {/* Fetching it again failed: what's on screen stays, below the message. */}
      {dashboard.isRefetchError && <LoadError />}
      {dashboard.isPending ? (
        <Loading />
      ) : dashboard.isLoadingError ? (
        <LoadError />
      ) : (
        <>
          {isEmpty && (
            <div className="panel welcome-panel">
              <p className="welcome">
                Nothing here yet. Start with the organizations you sell to, and the rest follows.
              </p>
              <Button
                variant="primary"
                icon={<Plus size={16} />}
                onClick={() => setAddingOrg(true)}
              >
                Add organization
              </Button>
            </div>
          )}
          <Figures figures={dashboard.data.figures} today={dashboard.data.today ?? todayISO()} />
          <div className="dash-grid">
            <Funnel counts={dashboard.data.funnel} />
            <div className="dash-stack">
              <RevenueChart rows={monthRows(dashboard.data.months)} />
              <WonLostChart rows={monthRows(dashboard.data.months)} />
            </div>
          </div>
          <div className="dash-bottom">
            <FollowUps groups={dashboard.data.follow_ups} />
            <RecentActivity activities={dashboard.data.recent} />
          </div>
        </>
      )}
      <DealForm open={addingDeal} onOpenChange={setAddingDeal} />
      <OrganizationForm open={addingOrg} onOpenChange={setAddingOrg} />
    </>
  )
}
