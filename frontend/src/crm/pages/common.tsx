import { Link } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { ApiError, COULDNT_LOAD } from '../../lib/api'
import { Unlinked } from '../badges'

export function Loading() {
  return (
    <p className="caption" role="status">
      Loading…
    </p>
  )
}

/** A record page while it loads: already the header row, with its search box and your initials. */
export function RecordLoading({ table, to }: { table: string; to: string }) {
  return (
    <PageHeader
      title={
        <span className="secondary" role="status">
          Loading…
        </span>
      }
      back={{ to, label: table }}
    />
  )
}

export function LoadError() {
  return (
    <div className="form-error" role="alert">
      {COULDNT_LOAD}
    </div>
  )
}

/** A record page whose record couldn't be fetched: still the header row, with its search box and your initials. */
export function RecordLoadError({ table, to }: { table: string; to: string }) {
  return (
    <>
      <PageHeader title="Couldn't load" back={{ to, label: table }} />
      <LoadError />
    </>
  )
}

/** "Not found" with a link back to its table. */
export function RecordNotFound({ table, to }: { table: string; to: string }) {
  return (
    <>
      <PageHeader
        title="Not found"
        subtitle={`There's no record at this address. It may have been deleted.`}
        back={{ to, label: table }}
      />
      <Link to={to}>Back to {table.toLowerCase()}</Link>
    </>
  )
}

export function isNotFound(error: unknown) {
  return error instanceof ApiError && error.isNotFound
}

export function OrganizationLink({ id, name }: { id: number | null; name: string | null }) {
  if (id === null || name === null) return <Unlinked>No organization</Unlinked>
  return <Link to={`/organizations/${id}`}>{name}</Link>
}

export function ContactLink({ id, name }: { id: number | null; name: string | null }) {
  if (id === null || name === null) return <Unlinked>No contact</Unlinked>
  return <Link to={`/contacts/${id}`}>{name}</Link>
}

export function WebsiteLink({ url }: { url: string | null }) {
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
    </a>
  )
}
