import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { formatDate, todayISO } from '../../lib/dates'
import { usd } from '../../lib/money'
import { AddedBy } from '../AddedBy'
import { LateBadge, StageBadge } from '../badges'
import { expectedRevenue } from '../board'
import { DeleteRecord } from '../DeleteRecord'
import { DealForm } from '../forms/DealForm'
import { useDeal } from '../queries'
import { isLate, isSetByHand } from '../rules'
import { stageName } from '../stages'
import { Timeline } from '../Timeline'
import {
  ContactLink,
  LoadError,
  OrganizationLink,
  RecordLoadError,
  RecordLoading,
  RecordNotFound,
  isNotFound,
} from './common'

export function Deal() {
  const id = Number(useParams().id)
  const query = useDeal(id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (query.isPending) return <RecordLoading table="Deals" to="/deals" />
  if (isNotFound(query.error)) return <RecordNotFound table="Deals" to="/deals" />
  if (query.isLoadingError) return <RecordLoadError table="Deals" to="/deals" />
  const deal = query.data
  const late = isLate(deal, todayISO())
  const contactElsewhere =
    deal.contact_id !== null &&
    deal.contact_organization_id !== deal.organization_id &&
    deal.contact_organization_name !== null

  return (
    <>
      <PageHeader
        title={deal.name}
        subtitle={deal.organization_name ?? 'Deal'}
        back={{ to: '/deals', label: 'Deals' }}
        meta={<AddedBy record={deal} />}
        actions={
          <>
            <Button icon={<Pencil size={15} />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button icon={<Trash2 size={15} />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </>
        }
      />
      {/* Fetching it again failed: the page, and any open form, stay as they were. */}
      {query.isRefetchError && <LoadError />}
      <div className="record-grid">
        <section className="panel" aria-label="Details">
          <div className="panel-head">
            <h2>Details</h2>
            <StageBadge stage={deal.stage} />
          </div>
          <dl className="details">
            <dt>Organization</dt>
            <dd>
              <OrganizationLink id={deal.organization_id} name={deal.organization_name} />
            </dd>
            <dt>Main contact</dt>
            <dd>
              <ContactLink id={deal.contact_id} name={deal.contact_name} />
              {contactElsewhere && (
                <div className="caption">Now at {deal.contact_organization_name}</div>
              )}
            </dd>
            <dt>Stage</dt>
            <dd>
              {stageName(deal.stage)}
              {deal.stage === 'lost' && deal.lost_at_stage && (
                <div className="caption">Lost at {stageName(deal.lost_at_stage)}</div>
              )}
            </dd>
            <dt>Value</dt>
            <dd className="num">{usd(deal.value)}</dd>
            <dt>Probability</dt>
            <dd>
              <span className="num">{deal.probability}%</span>
              {isSetByHand(deal) && <span className="secondary"> (set by hand)</span>}
            </dd>
            <dt>Expected revenue</dt>
            <dd className="num">{usd(expectedRevenue(deal))}</dd>
            <dt>Close date</dt>
            <dd>
              <span className={late ? 'num late-text' : 'num'}>{formatDate(deal.close_date)}</span>
              {late && <LateBadge />}
            </dd>
          </dl>
        </section>
        <Timeline on={{ dealId: deal.id }} />
      </div>
      <DealForm open={editing} onOpenChange={setEditing} deal={deal} />
      <DeleteRecord
        kind="deal"
        id={deal.id}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate('/deals')}
      />
    </>
  )
}
