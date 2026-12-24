import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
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
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { todayISO } from '../../lib/dates'
import { useLayout, type Layout } from '../../lib/layout'
import { groupByStage } from '../board'
import { DealForm } from '../forms/DealForm'
import { LoadError, Loading } from '../pages/common'
import { useDeals, useMoveDeal } from '../queries'
import { STAGE_KEYS } from '../stages'
import type { Deal, StageKey } from '../types'
import { Column } from './Column'
import { CardBody } from './DealCard'
import { StagePicker } from './StagePicker'
import { StageStrip } from './StageStrip'
import { useStageOnScreen } from './useStageOnScreen'

/** The ids of each stage's deals, in order. */
type Order = Record<StageKey, number[]>

const HOW_TO_MOVE: Record<Layout, string> = {
  computer: 'Drag cards between stages, or up and down to reorder',
  tablet: 'Press and hold a card to drag it',
  phone: 'Swipe between stages',
}

/** A phone goes past stages slowly enough to stop at one. The others keep the library's speed. */
const PHONE_SCROLLING = { acceleration: 4 }

const dealIdOf = (id: UniqueIdentifier) =>
  String(id).startsWith('deal-') ? Number(String(id).slice(5)) : null
const stageOfColumn = (id: UniqueIdentifier) =>
  String(id).startsWith('column-') ? (String(id).slice(7) as StageKey) : null

/** The column level with the pointer, when it's between two of them or below them all. */
const columnBeside: CollisionDetection = ({
  pointerCoordinates,
  droppableContainers,
  droppableRects,
}) => {
  if (!pointerCoordinates) return []
  const { x } = pointerCoordinates
  const distances = droppableContainers.flatMap(({ id }) => {
    const rect = stageOfColumn(id) !== null ? droppableRects.get(id) : undefined
    return rect ? [{ id, distance: Math.max(rect.left - x, x - rect.right, 0) }] : []
  })
  return distances.sort((a, b) => a.distance - b.distance).slice(0, 1)
}

/**
 * Prefer the card under the pointer, then the column under it, so an empty column takes drops too.
 * With a pointer, the column depends on nothing else: going by what the held card overlaps would
 * change the answer as the other cards make room for it, back and forth without end.
 */
const collisions: CollisionDetection = (args) => {
  const hits = args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)
  const cards = hits.filter((hit) => dealIdOf(hit.id) !== null)
  if (cards.length > 0) {
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => cards.some((h) => h.id === c.id)),
    })
  }
  if (hits.length > 0) return hits
  return args.pointerCoordinates ? columnBeside(args) : closestCorners(args)
}

/** The mouse drags at once. A finger has to hold still first, so that a swipe still scrolls. */
function useDragSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Space lifts and drops; Enter opens the deal.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )
}

/**
 * Moving a deal with its Move button: to the top of the stage picked. Its card, and the focus with
 * it, leaves the stage, so the focus goes to the card after it, or to the stage's "Add deal".
 */
function useMoveToTop(
  columns: Record<StageKey, Deal[]>,
  move: ReturnType<typeof useMoveDeal>['move'],
) {
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    if (focusNext.current) document.querySelector<HTMLElement>(focusNext.current)?.focus()
    focusNext.current = null
  }, [columns])

  return (deal: Deal, stage: StageKey) => {
    const cards = columns[deal.stage]
    const next = cards[cards.findIndex((card) => card.id === deal.id) + 1]
    focusNext.current = next
      ? `[data-deal-id="${next.id}"] [role="button"]`
      : `[data-stage="${deal.stage}"] .add`
    move({ id: deal.id, stage, index: 0 })
  }
}

export function Pipeline() {
  const screen = useLayout()
  const deals = useDeals()
  const { move } = useMoveDeal()
  const today = todayISO()
  const [adding, setAdding] = useState<StageKey | null>(null)
  // While a card is held, the board shows this order, so other columns make room for it.
  const [dragOrder, setDragOrder] = useState<Order | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const sensors = useDragSensors()
  const { stage: stageOnScreen, boardRef, onScroll, showStage } = useStageOnScreen()

  const columns = useMemo(() => groupByStage(deals.data ?? []), [deals.data])
  const byId = useMemo(() => new Map((deals.data ?? []).map((d) => [d.id, d])), [deals.data])
  const savedOrder = useMemo(
    () =>
      Object.fromEntries(STAGE_KEYS.map((key) => [key, columns[key].map((d) => d.id)])) as Order,
    [columns],
  )
  const order = dragOrder ?? savedOrder
  const moveToTop = useMoveToTop(columns, move)
  const stageHolding = (id: number, from: Order) =>
    STAGE_KEYS.find((key) => from[key].includes(id)) ?? null

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(dealIdOf(active.id))
    setDragOrder(savedOrder)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const id = dealIdOf(active.id)
    if (id === null || !over) return
    setDragOrder((current) => {
      const from = current ?? savedOrder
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
    setDragOrder(null)
    setActiveId(null)
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = dealIdOf(active.id)
    const current = dragOrder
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
    // Update the board before clearing the drag order, so nothing jumps back for a frame.
    if (!unchanged) move({ id, stage, index })
    finish()
    // On a phone the board may be between two stages: it settles on the one dropped in.
    requestAnimationFrame(() => showStage(stage))
  }

  const add = (
    <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding('intro_call')}>
      Add deal
    </Button>
  )
  const active = activeId !== null ? byId.get(activeId) : undefined

  return (
    <>
      <PageHeader title="Pipeline" subtitle={HOW_TO_MOVE[screen]} actions={add} />
      {/* Fetching it again failed: what's on screen stays, below the message. */}
      {deals.isRefetchError && <LoadError />}
      {deals.isPending ? (
        <Loading />
      ) : deals.isLoadingError ? (
        <LoadError />
      ) : (
        <>
          <StageStrip
            deals={deals.data}
            columns={columns}
            picker={
              screen === 'phone' && (
                <StagePicker columns={columns} onScreen={stageOnScreen} onPick={showStage} />
              )
            }
          />
          <DndContext
            sensors={sensors}
            collisionDetection={collisions}
            autoScroll={screen === 'phone' ? PHONE_SCROLLING : true}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDragCancel={finish}
          >
            <div
              ref={boardRef}
              className={`board-wrap${active ? ' holding' : ''}`}
              onScroll={onScroll}
            >
              <div className="board">
                {STAGE_KEYS.map((stage) => (
                  <Column
                    key={stage}
                    stage={stage}
                    cards={order[stage]
                      .map((id) => byId.get(id))
                      .filter((d): d is Deal => d !== undefined)}
                    saved={columns[stage]}
                    today={today}
                    onAdd={() => setAdding(stage)}
                    onMove={screen === 'computer' ? undefined : moveToTop}
                  />
                ))}
              </div>
            </div>
            <DragOverlay dropAnimation={null}>
              {active ? (
                <div className="card overlay">
                  <div className="card-main">
                    <CardBody deal={active} today={today} />
                  </div>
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
