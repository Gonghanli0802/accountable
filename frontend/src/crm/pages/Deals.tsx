import { createColumnHelper } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { formatDate, todayISO } from '../../lib/dates'
import { usd } from '../../lib/money'
import { LateBadge, StageBadge } from '../badges'
import { expectedRevenue } from '../board'
import { DeleteRecord } from '../DeleteRecord'
import { DealForm } from '../forms/DealForm'
import { useDeals } from '../queries'
import { isLate } from '../rules'
import { stageIndex, stageName } from '../stages'
import type { Deal } from '../types'
import { ContactLink, LoadError, Loading, OrganizationLink } from './common'
import { RowActions } from './RowActions'

const column = createColumnHelper<Deal>()

export function Deals() {
  const deals = useDeals()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Deal | null>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)
  const today = todayISO()

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: 'Name',
        sortingFn: 'text',
        cell: (c) => (
          <Link className="name-link" to={`/deals/${c.row.original.id}`}>
            {c.getValue()}
          </Link>
        ),
      }),
      column.accessor((d) => d.organization_name ?? '', {
        id: 'organization',
        header: 'Organization',
        sortingFn: 'text',
        cell: (c) => (
          <OrganizationLink
            id={c.row.original.organization_id}
            name={c.row.original.organization_name}
          />
        ),
      }),
      column.accessor((d) => d.contact_name ?? '', {
        id: 'contact',
        header: 'Main contact',
        sortingFn: 'text',
        cell: (c) => (
          <ContactLink id={c.row.original.contact_id} name={c.row.original.contact_name} />
        ),
      }),
      // Sorting by stage follows the pipeline order, not the alphabet.
      column.accessor((d) => stageIndex(d.stage), {
        id: 'stage',
        header: 'Stage',
        cell: (c) => <StageBadge stage={c.row.original.stage} />,
      }),
      column.accessor('value', {
        header: 'Value',
        meta: { right: true },
        cell: (c) => <span className="num">{usd(c.getValue())}</span>,
      }),
      column.accessor('probability', {
        header: 'Probability',
        meta: { right: true },
        cell: (c) => <span className="num">{c.getValue()}%</span>,
      }),
      column.accessor((d) => expectedRevenue(d), {
        id: 'expected',
        header: 'Expected revenue',
        meta: { right: true },
        cell: (c) => <span className="num">{usd(c.getValue())}</span>,
      }),
      column.accessor('close_date', {
        header: 'Close date',
        cell: (c) => {
          const late = isLate(c.row.original, today)
          return (
            <span className="nowrap">
              <span className={late ? 'num late-text' : 'num'}>{formatDate(c.getValue())}</span>
              {late && <LateBadge />}
            </span>
          )
        },
      }),
      column.display({
        id: 'actions',
        header: () => <span className="visually-hidden">Actions</span>,
        meta: { className: 'row-actions' },
        cell: (c) => (
          <RowActions
            name={c.row.original.name}
            onEdit={() => setEditing(c.row.original)}
            onDelete={() => setDeleting(c.row.original)}
          />
        ),
      }),
    ],
    [today],
  )

  const add = (
    <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
      Add deal
    </Button>
  )

  return (
    <>
      <PageHeader title="Deals" subtitle="Every deal, open and closed" actions={add} />
      {/* Fetching it again failed: what's on screen stays, below the message. */}
      {deals.isRefetchError && <LoadError />}
      {deals.isPending ? (
        <Loading />
      ) : deals.isLoadingError ? (
        <LoadError />
      ) : (
        <DataTable
          data={deals.data}
          columns={columns}
          rowKey={(d) => d.id}
          searchText={(d) =>
            [d.name, d.organization_name, d.contact_name, stageName(d.stage)].join(' ')
          }
          searchLabel="Search deals"
          defaultSort={[{ id: 'close_date', desc: false }]}
          empty={
            <div className="empty">
              <div>No deals yet</div>
              {add}
            </div>
          }
        />
      )}
      <DealForm open={adding} onOpenChange={setAdding} />
      <DealForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        deal={editing ?? undefined}
      />
      {deleting && (
        <DeleteRecord
          kind="deal"
          id={deleting.id}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
