import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { usdShortWithCurrency } from '../../lib/money'
import { sums } from '../board'
import { stage as stageOf, stageInk } from '../stages'
import type { Deal, StageKey } from '../types'
import { DealCard, cardId } from './DealCard'

export const columnId = (stage: StageKey) => `column-${stage}`

type Props = {
  stage: StageKey
  /** The cards to show, in order (while dragging, this includes a card being held over the column). */
  cards: Deal[]
  /** The deals saved in this column, for the totals. */
  saved: Deal[]
  today: string
  onAdd: () => void
}

export function Column({ stage, cards, saved, today, onAdd }: Props) {
  const s = stageOf(stage)
  const { setNodeRef } = useDroppable({ id: columnId(stage) })
  const total = sums(saved)
  return (
    <section ref={setNodeRef} className="col" aria-label={s.name} data-stage={stage}>
      <header className="col-head">
        <div className="col-title">
          <span className="pill" style={{ background: s.color, color: stageInk(stage) }}>
            {s.name}
          </span>
          <span className="col-count num" data-testid="column-count">
            {saved.length} · {s.probability}%
          </span>
        </div>
        <div className="col-figs">
          <div>
            <div className="l">Value</div>
            <div className="v num" data-testid="column-value" title={`${total.value} USD`}>
              {usdShortWithCurrency(total.value)}
            </div>
          </div>
          <div>
            <div className="l">Expected</div>
            <div className="v num" data-testid="column-expected" title={`${total.expected} USD`}>
              {usdShortWithCurrency(total.expected)}
            </div>
          </div>
        </div>
      </header>
      <SortableContext
        items={cards.map((d) => cardId(d.id))}
        strategy={verticalListSortingStrategy}
      >
        <div className="col-cards">
          {cards.length === 0 && <p className="col-empty">No deals</p>}
          {cards.map((deal) => (
            <DealCard key={deal.id} deal={deal} today={today} />
          ))}
        </div>
      </SortableContext>
      <button type="button" className="add" onClick={onAdd}>
        <Plus size={15} aria-hidden="true" />
        Add deal
      </button>
    </section>
  )
}
