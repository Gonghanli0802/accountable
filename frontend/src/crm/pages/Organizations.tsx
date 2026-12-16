import { createColumnHelper } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { usd } from '../../lib/money'
import { DeleteRecord } from '../DeleteRecord'
import { OrganizationForm } from '../forms/OrganizationForm'
import { useOrganizations } from '../queries'
import type { OrganizationListItem } from '../types'
import { LoadError, Loading, WebsiteLink } from './common'
import { RowActions } from './RowActions'

const column = createColumnHelper<OrganizationListItem>()

export function Organizations() {
  const organizations = useOrganizations()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<OrganizationListItem | null>(null)
  const [deleting, setDeleting] = useState<OrganizationListItem | null>(null)

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: 'Name',
        sortingFn: 'text',
        cell: (c) => (
          <Link className="name-link" to={`/organizations/${c.row.original.id}`}>
            {c.getValue()}
          </Link>
        ),
      }),
      column.accessor((o) => o.industry ?? '', {
        id: 'industry',
        header: 'Industry',
        sortingFn: 'text',
      }),
      column.accessor((o) => o.website ?? '', {
        id: 'website',
        header: 'Website',
        sortingFn: 'text',
        cell: (c) => <WebsiteLink url={c.row.original.website} />,
      }),
      column.accessor('contact_count', {
        header: 'Contacts',
        meta: { right: true },
        cell: (c) => <span className="num">{c.getValue()}</span>,
      }),
      column.accessor('open_deal_count', {
        header: 'Open deals',
        meta: { right: true },
        cell: (c) => <span className="num">{c.getValue()}</span>,
      }),
      column.accessor('open_pipeline', {
        header: 'Open pipeline',
        meta: { right: true },
        cell: (c) => <span className="num">{usd(c.getValue())}</span>,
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
    [],
  )

  const add = (
    <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
      Add organization
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Organizations"
        subtitle="The clinics and programs you sell to"
        actions={add}
      />
      {/* Fetching it again failed: what's on screen stays, below the message. */}
      {organizations.isRefetchError && <LoadError />}
      {organizations.isPending ? (
        <Loading />
      ) : organizations.isLoadingError ? (
        <LoadError />
      ) : (
        <DataTable
          data={organizations.data}
          columns={columns}
          rowKey={(o) => o.id}
          searchText={(o) => [o.name, o.industry, o.website].join(' ')}
          searchLabel="Search organizations"
          defaultSort={[{ id: 'name', desc: false }]}
          empty={
            <div className="empty">
              <div>No organizations yet</div>
              {add}
            </div>
          }
        />
      )}
      <OrganizationForm open={adding} onOpenChange={setAdding} />
      <OrganizationForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing ?? undefined}
      />
      {deleting && (
        <DeleteRecord
          kind="organization"
          id={deleting.id}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
