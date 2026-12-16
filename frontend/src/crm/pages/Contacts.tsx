import { createColumnHelper } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { STATUS_LABELS, StatusBadge } from '../badges'
import { DeleteRecord } from '../DeleteRecord'
import { ContactForm } from '../forms/ContactForm'
import { useContacts } from '../queries'
import type { Contact, ContactStatus } from '../types'
import { LoadError, Loading, OrganizationLink } from './common'
import { RowActions } from './RowActions'

const column = createColumnHelper<Contact>()
type Filter = 'all' | ContactStatus
const STATUS_ORDER: ContactStatus[] = ['lead', 'qualified', 'customer']
const searchText = (c: Contact) =>
  [c.name, c.organization_name, c.job_title, c.email, c.phone].join(' ')

export function Contacts() {
  const contacts = useContacts()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Contact | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Filter>('all')

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: 'Name',
        sortingFn: 'text',
        cell: (c) => (
          <Link className="name-link" to={`/contacts/${c.row.original.id}`}>
            {c.getValue()}
          </Link>
        ),
      }),
      column.accessor((c) => c.organization_name ?? '', {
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
      column.accessor((c) => c.job_title ?? '', {
        id: 'job_title',
        header: 'Job title',
        sortingFn: 'text',
      }),
      column.accessor('email', {
        header: 'Email',
        sortingFn: 'text',
        cell: (c) => <a href={`mailto:${c.getValue()}`}>{c.getValue()}</a>,
      }),
      column.accessor((c) => c.phone ?? '', {
        id: 'phone',
        header: 'Phone',
        sortingFn: 'text',
        cell: (c) => <span className="num">{c.getValue()}</span>,
      }),
      column.accessor((c) => STATUS_ORDER.indexOf(c.status), {
        id: 'status',
        header: 'Status',
        cell: (c) => <StatusBadge status={c.row.original.status} />,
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

  // The filter's counts follow the search, so the two work together.
  const found = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (contacts.data ?? []).filter((c) => !q || searchText(c).toLowerCase().includes(q))
  }, [contacts.data, query])
  const count = (filter: Filter) =>
    filter === 'all' ? found.length : found.filter((c) => c.status === filter).length
  const filter = useCallback((c: Contact) => status === 'all' || c.status === status, [status])

  const add = (
    <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
      Add contact
    </Button>
  )
  const filterButtons = (
    <div className="filter" role="group" aria-label="Status">
      {(['all', ...STATUS_ORDER] as Filter[]).map((f) => (
        <button key={f} type="button" aria-pressed={status === f} onClick={() => setStatus(f)}>
          {f === 'all' ? 'All' : STATUS_LABELS[f]}
          <span className="count">{count(f)}</span>
        </button>
      ))}
    </div>
  )

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="The people at the organizations you sell to"
        actions={add}
      />
      {/* Fetching it again failed: what's on screen stays, below the message. */}
      {contacts.isRefetchError && <LoadError />}
      {contacts.isPending ? (
        <Loading />
      ) : contacts.isLoadingError ? (
        <LoadError />
      ) : (
        <DataTable
          data={contacts.data}
          columns={columns}
          rowKey={(c) => c.id}
          searchText={searchText}
          searchLabel="Search contacts"
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          tools={contacts.data.length > 0 ? filterButtons : undefined}
          defaultSort={[{ id: 'name', desc: false }]}
          empty={
            <div className="empty">
              <div>No contacts yet</div>
              {add}
            </div>
          }
        />
      )}
      <ContactForm open={adding} onOpenChange={setAdding} />
      <ContactForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        contact={editing ?? undefined}
      />
      {deleting && (
        <DeleteRecord
          kind="contact"
          id={deleting.id}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
