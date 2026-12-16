import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { todayISO } from '../../lib/dates'
import { groupByStage } from '../board'
import { DealForm } from '../forms/DealForm'
import { LoadError, Loading } from '../pages/common'
import { useDeals, useMoveDeal } from '../queries'
import { STAGE_KEYS } from '../stages'
import type { Deal, StageKey } from '../types'
import { Column } from './Column'
import { CardBody } from './DealCard'
import { StageStrip } from './StageStrip'

type Layout = Record<StageKey, number[]>

const dealIdOf = (id: UniqueIdentifier) =>
  String(id).startsWith('deal-') ? Number(String(id).slice(5)) : null
const stageOfColumn = (id: UniqueIdentifier) =>
  String(id).startsWith('column-') ? (String(id).slice(7) as StageKey) : null

/** Prefer the card under the pointer, then the column under it, so an empty column takes drops too. */
const collisions: CollisionDetection = (args) => {
  const pointer = pointerWithin(args)
  const hits = pointer.length > 0 ? pointer : rectIntersection(args)
  const cards = hits.filter((hit) => dealIdOf(hit.id) !== null)
  if (cards.length > 0) {
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => cards.some((h) => h.id === c.id)),
    })
  }
  return hits.length > 0 ? hits : closestCorners(args)
}

export function Pipeline() {
  const deals = useDeals()
  const { move } = useMoveDeal()
  const today = todayISO()
  const [adding, setAdding] = useState<StageKey | null>(null)
  // While a card is held, the board shows this layout, so other columns make room for it.
  const [dragLayout, setDragLayout] = useState<Layout | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Space lifts and drops; Enter opens the deal.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const columns = useMemo(() => groupByStage(deals.data ?? []), [deals.data])
  const byId = useMemo(() => new Map((deals.data ?? []).map((d) => [d.id, d])), [deals.data])
  const savedLayout = useMemo(
    () =>
      Object.fromEntries(STAGE_KEYS.map((key) => [key, columns[key].map((d) => d.id)])) as Layout,
    [columns],
  )
  const layout = dragLayout ?? savedLayout
  const stageHolding = (id: number, from: Layout) =>
    STAGE_KEYS.find((key) => from[key].includes(id)) ?? null

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(dealIdOf(active.id))
    setDragLayout(savedLayout)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const id = dealIdOf(active.id)
    if (id === null || !over) return
    setDragLayout((current) => {
      const from = current ?? savedLayout
      const fromStage = stageHolding(id, from)
      const overCard = dealIdOf(over.id)
      const toStage =
        stageOfColumn(over.id) ?? (overCard !== null ? stageHolding(overCard, from) : null)
      if (!fromStage || !toStage || fromStage === toStage) return current
      const target = [...from[toStage]]
      let index = target.length
      if (overCard !== null) {
        index = target.indexOf(overCard)
        const held = active.rect.current.translated
        if (held && held.top > over.rect.top + over.rect.height / 2) index += 1
      }
      target.splice(index, 0, id)
      return { ...from, [fromStage]: from[fromStage].filter((x) => x !== id), [toStage]: target }
    })
  }

  function finish() {
    setDragLayout(null)
    setActiveId(null)
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = dealIdOf(active.id)
    const current = dragLayout
    if (id === null || !over || !current) return finish()
    const stage = stageHolding(id, current)
    if (!stage) return finish()
    const list = current[stage]
    const oldIndex = list.indexOf(id)
    const overCard = dealIdOf(over.id)
    let newIndex = oldIndex
    if (overCard !== null && list.includes(overCard)) newIndex = list.indexOf(overCard)
    // Dropped on the column itself rather than a card: to the bottom, as in any other column.
    else if (stageOfColumn(over.id) === stage) newIndex = list.length - 1
    const finalList = arrayMove(list, oldIndex, newIndex)
    const index = finalList.indexOf(id)
    const original = byId.get(id)
    const unchanged =
      original && original.stage === stage && columns[stage].findIndex((d) => d.id === id) === index
    // Update the board before clearing the drag layout, so nothing jumps back for a frame.
    if (!unchanged) move({ id, stage, index })
    finish()
  }

  const add = (
    <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding('intro_call')}>
      Add deal
    </Button>
  )
  const active = activeId !== null ? byId.get(activeId) : undefined

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Drag cards between stages, or up and down to reorder"
        actions={add}
      />
      {/* Fetching it again failed: what's on screen stays, below the message. */}
      {deals.isRefetchError && <LoadError />}
      {deals.isPending ? (
        <Loading />
      ) : deals.isLoadingError ? (
        <LoadError />
      ) : (
        <>
          <StageStrip deals={deals.data} columns={columns} />
          <DndContext
            sensors={sensors}
            collisionDetection={collisions}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDragCancel={finish}
          >
            <div className="board-wrap">
              <div className="board">
                {STAGE_KEYS.map((stage) => (
                  <Column
                    key={stage}
                    stage={stage}
                    cards={layout[stage]
                      .map((id) => byId.get(id))
                      .filter((d): d is Deal => d !== undefined)}
                    saved={columns[stage]}
                    today={today}
                    onAdd={() => setAdding(stage)}
                  />
                ))}
              </div>
            </div>
            <DragOverlay dropAnimation={null}>
              {active ? (
                <div className="card overlay">
                  <CardBody deal={active} today={today} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </>
      )}
      <DealForm
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        stage={adding ?? undefined}
      />
    </>
  )
}
