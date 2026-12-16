import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { formatDate } from '../../lib/dates'
import { usd } from '../../lib/money'
import { AddedBy } from '../AddedBy'
import { StageBadge, StatusBadge } from '../badges'
import { DeleteRecord } from '../DeleteRecord'
import { ContactForm } from '../forms/ContactForm'
import { DealForm } from '../forms/DealForm'
import { OrganizationForm } from '../forms/OrganizationForm'
import { useOrganization } from '../queries'
import {
  LoadError,
  RecordLoadError,
  RecordLoading,
  RecordNotFound,
  WebsiteLink,
  isNotFound,
} from './common'

export function Organization() {
  const id = Number(useParams().id)
  const organization = useOrganization(id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [addingContact, setAddingContact] = useState(false)
  const [addingDeal, setAddingDeal] = useState(false)

  if (organization.isPending) return <RecordLoading table="Organizations" to="/organizations" />
  if (isNotFound(organization.error))
    return <RecordNotFound table="Organizations" to="/organizations" />
  if (organization.isLoadingError)
    return <RecordLoadError table="Organizations" to="/organizations" />
  const org = organization.data

  return (
    <>
      <PageHeader
        title={org.name}
        subtitle={org.industry ?? 'Organization'}
        back={{ to: '/organizations', label: 'Organizations' }}
        meta={<AddedBy record={org} />}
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
      {organization.isRefetchError && <LoadError />}
      <div className="record-grid">
        <section className="panel" aria-label="Details">
          <div className="panel-head">
            <h2>Details</h2>
          </div>
          <dl className="details">
            <dt>Website</dt>
            <dd>
              {org.website ? (
                <WebsiteLink url={org.website} />
              ) : (
                <span className="secondary">None</span>
              )}
            </dd>
            <dt>Industry</dt>
            <dd>{org.industry ?? <span className="secondary">None</span>}</dd>
            <dt>Notes</dt>
            <dd className="notes">{org.notes ?? <span className="secondary">None</span>}</dd>
          </dl>
        </section>
        <div className="record-side">
          <section className="panel" aria-label="Contacts">
            <div className="panel-head">
              <h2>Contacts</h2>
              <Button icon={<Plus size={15} />} onClick={() => setAddingContact(true)}>
                Add contact
              </Button>
            </div>
            {org.contacts.length === 0 ? (
              <p className="empty-inline">No contacts yet</p>
            ) : (
              <ul className="linked-list">
                {org.contacts.map((c) => (
                  <li key={c.id}>
                    <div>
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      <div className="meta">{c.job_title}</div>
                    </div>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel" aria-label="Deals">
            <div className="panel-head">
              <h2>Deals</h2>
              <Button icon={<Plus size={15} />} onClick={() => setAddingDeal(true)}>
                Add deal
              </Button>
            </div>
            {org.deals.length === 0 ? (
              <p className="empty-inline">No deals yet</p>
            ) : (
              <ul className="linked-list">
                {org.deals.map((d) => (
                  <li key={d.id}>
                    <div>
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      <div className="meta num">
                        {usd(d.value)} · closes {formatDate(d.close_date)}
                      </div>
                    </div>
                    <StageBadge stage={d.stage} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      <OrganizationForm open={editing} onOpenChange={setEditing} organization={org} />
      <ContactForm open={addingContact} onOpenChange={setAddingContact} organizationId={org.id} />
      <DealForm open={addingDeal} onOpenChange={setAddingDeal} organizationId={org.id} />
      <DeleteRecord
        kind="organization"
        id={org.id}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate('/organizations')}
      />
    </>
  )
}
