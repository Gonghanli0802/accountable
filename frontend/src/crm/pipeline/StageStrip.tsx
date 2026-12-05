import { Fragment } from 'react'
import { usd } from '../../lib/money'
import { totals } from '../board'
import { STAGES } from '../stages'
import type { Deal, StageKey } from '../types'

/** Small chips for the open stages with their deal counts, and the open pipeline's totals on the right. */
export function StageStrip({
  deals,
  columns,
}: {
  deals: Deal[]
  columns: Record<StageKey, Deal[]>
}) {
  const open = totals(deals)
  return (
    <div className="strip">
      <div className="strip-stages" aria-label="Deals in each open stage">
        {STAGES.filter((s) => s.open).map((s, i) => (
          <Fragment key={s.key}>
            {i > 0 && (
              <span className="strip-arrow" aria-hidden="true">
                ›
              </span>
            )}
            <span className="strip-chip" title={s.name}>
              <i className="dot" style={{ background: s.color }} aria-hidden="true" />
              {s.short}
              <b className="num" aria-label={`${columns[s.key].length} deals in ${s.name}`}>
                {columns[s.key].length}
              </b>
            </span>
          </Fragment>
        ))}
      </div>
      <div className="strip-sums">
        <div>
          <div className="l">Open pipeline</div>
          <div className="v num" data-testid="open-pipeline">
            {usd(open.value)}
          </div>
        </div>
        <div>
          <div className="l">Expected revenue</div>
          <div className="v num" data-testid="expected-revenue">
            {usd(open.expected)}
          </div>
        </div>
      </div>
    </div>
  )
}
