import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CalendarDays, User } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { formatShortDate } from '../../lib/dates'
import { usd } from '../../lib/money'
import { LateBadge, Unlinked } from '../badges'
import { isLate, isSetByHand } from '../rules'
import type { Deal } from '../types'

export const cardId = (id: number) => `deal-${id}`

/** What a card shows. Used for the card in its column and for the one following the pointer. */
export function CardBody({ deal, today }: { deal: Deal; today: string }) {
  const late = isLate(deal, today)
  return (
    <>
      <div className="card-name">
        {deal.name}
        {late && <LateBadge />}
      </div>
      <div className="card-org">
        {deal.organization_name ?? <Unlinked>No organization</Unlinked>}
      </div>
      <div className="card-row">
        <span className="card-value num">{usd(deal.value)}</span>
        <span className={`card-date num${late ? ' late' : ''}`}>
          <CalendarDays size={12} aria-hidden="true" />
          {formatShortDate(deal.close_date)}
        </span>
      </div>
      <div className="card-who">
        <User size={12} aria-hidden="true" />
        {deal.contact_name ?? <Unlinked>No contact</Unlinked>} ·{' '}
        <span className="num">{deal.probability}%</span>
        {isSetByHand(deal) && <span> (set by hand)</span>}
      </div>
    </>
  )
}

/** A card on the board: drag it with the mouse or the keyboard (Space to lift), click or press Enter to open the deal. */
export function DealCard({ deal, today }: { deal: Deal; today: string }) {
  const navigate = useNavigate()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cardId(deal.id),
  })
  const open = () => navigate(`/deals/${deal.id}`)
  return (
    <div
      ref={setNodeRef}
      className={`card${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-testid="deal-card"
      data-deal-id={deal.id}
      {...attributes}
      {...listeners}
      // The same role and tab stop dnd-kit's attributes give, written out so the linter can see them.
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter') open()
        else listeners?.onKeyDown?.(event)
      }}
    >
      <CardBody deal={deal} today={today} />
    </div>
  )
}
