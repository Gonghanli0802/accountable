import { Pencil, Trash2 } from 'lucide-react'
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
import { useContact } from '../queries'
import { Timeline } from '../Timeline'
import {
  LoadError,
  OrganizationLink,
  RecordLoadError,
  RecordLoading,
  RecordNotFound,
  isNotFound,
} from './common'

/** On a phone or a tablet, an address too long for one line goes on after its "@". */
function EmailLink({ email }: { email: string }) {
  const at = email.indexOf('@') + 1
  return (
    <a href={`mailto:${email}`}>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </a>
  )
}

export function Contact() {
  const id = Number(useParams().id)
  const contact = useContact(id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (contact.isPending) return <RecordLoading table="Contacts" to="/contacts" />
  if (isNotFound(contact.error)) return <RecordNotFound table="Contacts" to="/contacts" />
  if (contact.isLoadingError) return <RecordLoadError table="Contacts" to="/contacts" />
  const person = contact.data

  return (
    <>
      <PageHeader
        title={person.name}
        subtitle={
          [person.job_title, person.organization_name].filter(Boolean).join(' at ') || 'Contact'
        }
        back={{ to: '/contacts', label: 'Contacts' }}
        meta={<AddedBy record={person} />}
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
      {contact.isRefetchError && <LoadError />}
      <div className="record-grid">
        <div className="record-side">
          <section className="panel" aria-label="Details">
            <div className="panel-head">
              <h2>Details</h2>
              <StatusBadge status={person.status} />
            </div>
            <dl className="details">
              <dt>Organization</dt>
              <dd>
                <OrganizationLink id={person.organization_id} name={person.organization_name} />
              </dd>
              <dt>Job title</dt>
              <dd>{person.job_title ?? <span className="secondary">None</span>}</dd>
              <dt>Email</dt>
              <dd>
                <EmailLink email={person.email} />
              </dd>
              <dt>Phone</dt>
              <dd className="num">{person.phone ?? <span className="secondary">None</span>}</dd>
            </dl>
          </section>
          <section className="panel" aria-label="Deals">
            <div className="panel-head">
              <h2>Deals</h2>
              <span className="caption">As the main contact</span>
            </div>
            {person.deals.length === 0 ? (
              <p className="empty-inline">No deals yet</p>
            ) : (
              <ul className="linked-list">
                {person.deals.map((d) => (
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
        <Timeline on={{ contactId: person.id }} showDeals />
      </div>
      <ContactForm open={editing} onOpenChange={setEditing} contact={person} />
      <DeleteRecord
        kind="contact"
        id={person.id}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate('/contacts')}
      />
    </>
  )
}
