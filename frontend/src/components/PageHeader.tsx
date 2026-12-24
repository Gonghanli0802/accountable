import { createContext, useContext, type ReactNode } from 'react'
import { Link } from 'react-router'

/** What every page's header row holds beside the page's own buttons: the search box and the account menu. */
export type HeaderToolsValue = { search?: ReactNode; account?: ReactNode }

/** Filled by the shell, so every page's header gets the same tools without asking for them. */
export const HeaderTools = createContext<HeaderToolsValue>({})

type Props = {
  title: ReactNode
  subtitle?: ReactNode
  back?: { to: string; label: string }
  /** Under the subtitle, such as who added the record. */
  meta?: ReactNode
  actions?: ReactNode
}

/**
 * The header row: the title on the left; then on the right the search box, the page's buttons and
 * your initials. On a phone or a tablet the search and your initials are on the bar instead.
 */
export function PageHeader({ title, subtitle, back, meta, actions }: Props) {
  const { search, account } = useContext(HeaderTools)
  return (
    <header className={back ? 'page-header record-header' : 'page-header'}>
      <div className="page-heading">
        {back && (
          <Link to={back.to} className="back">
            ← {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {subtitle && <div className="subtitle">{subtitle}</div>}
        {meta && <div className="page-meta">{meta}</div>}
      </div>
      {(search || actions || account) && (
        <div className="header-tools">
          {search}
          {actions && <div className="actions">{actions}</div>}
          {account}
        </div>
      )}
    </header>
  )
}
