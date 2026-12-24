import { STAGES } from '../stages'
import type { Deal, StageKey } from '../types'

type Props = {
  columns: Record<StageKey, Deal[]>
  onScreen: StageKey
  onPick: (stage: StageKey) => void
}

/** A phone's eight stages with their counts, the one on screen marked. A tap goes to a stage. */
export function StagePicker({ columns, onScreen, onPick }: Props) {
  return (
    <div className="stage-picker" role="group" aria-label="Stages">
      {STAGES.map((stage) => {
        const count = columns[stage.key].length
        return (
          <button
            key={stage.key}
            type="button"
            className="stage-chip"
            aria-current={stage.key === onScreen || undefined}
            aria-label={`${stage.name}, ${count} ${count === 1 ? 'deal' : 'deals'}`}
            onClick={() => onPick(stage.key)}
          >
            <i className="dot" style={{ background: stage.color }} aria-hidden="true" />
            {stage.short}
            <b className="num">{count}</b>
          </button>
        )
      })}
    </div>
  )
}
