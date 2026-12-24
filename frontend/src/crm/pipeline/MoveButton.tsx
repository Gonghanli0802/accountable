import * as Popover from '@radix-ui/react-popover'
import { ArrowLeftRight } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { STAGES } from '../stages'
import type { Deal, StageKey } from '../types'

const LIST_WIDTH = 300
/** From the button to the list beside its card: past the card's and the column's own padding. */
const BESIDE = 32
const BELOW = 6
const FROM_THE_EDGE = 12

/** Beside the card where there's room, so it stays in view. On a phone there never is. */
function sideOf(button: HTMLElement | null): 'right' | 'left' | 'bottom' {
  if (!button) return 'bottom'
  const { left, right } = button.getBoundingClientRect()
  const needed = LIST_WIDTH + BESIDE + FROM_THE_EDGE
  if (window.innerWidth - right >= needed) return 'right'
  return left >= needed ? 'left' : 'bottom'
}

type Props = { deal: Deal; onMove: (stage: StageKey) => void }

/** Moves a deal without dragging it: a button on its card that lists the stages. */
export function MoveButton({ deal, onMove }: Props) {
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<ReturnType<typeof sideOf>>('bottom')
  const button = useRef<HTMLButtonElement>(null)
  const headingId = useId()

  function changeOpen(next: boolean) {
    if (next) setSide(sideOf(button.current))
    setOpen(next)
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <button ref={button} type="button" className="move-button" aria-label={`Move ${deal.name}`}>
          <ArrowLeftRight size={14} aria-hidden="true" />
          Move
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="move-list"
          aria-labelledby={headingId}
          side={side}
          sideOffset={side === 'bottom' ? BELOW : BESIDE}
          collisionPadding={FROM_THE_EDGE}
        >
          <h2 id={headingId}>Move {deal.name}</h2>
          <p>Pick a stage. It goes to the top.</p>
          <ul>
            {STAGES.map((stage) => {
              const here = stage.key === deal.stage
              return (
                <li key={stage.key}>
                  <button
                    type="button"
                    disabled={here}
                    onClick={() => {
                      setOpen(false)
                      onMove(stage.key)
                    }}
                  >
                    <i className="dot" style={{ background: stage.color }} aria-hidden="true" />
                    {stage.name}
                    {here && <span className="here-now">Here now</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
