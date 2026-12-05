import * as Tooltip from '@radix-ui/react-tooltip'
import { Fragment } from 'react'
import { useNavigate } from 'react-router'
import { usdShortWithCurrency } from '../../lib/money'
import { funnelView } from '../funnel'
import { stage, stageInk } from '../stages'
import type { FunnelCount } from '../types'

const deals = (n: number) => `${n} ${n === 1 ? 'deal' : 'deals'}`

/** Centred bars for the open stages and Won: the deals that reached each one. Clicking opens the Pipeline. */
export function Funnel({ counts }: { counts: FunnelCount[] }) {
  const navigate = useNavigate()
  const { bars, chips } = funnelView(counts)
  return (
    <section className="panel" aria-label="Sales funnel">
      <div className="panel-head">
        <h2>Sales funnel</h2>
        <span className="caption">
          All deals, lost ones counted up to the stage they were lost at
        </span>
      </div>
      <div className="fn">
        {bars.map((bar, i) => {
          const s = stage(bar.stage)
          const chip = i > 0 ? chips[i - 1] : null
          const detail =
            bar.movedOn === null
              ? `${s.name}: ${deals(bar.reached)} won`
              : `${s.name}: ${deals(bar.stillHere)} still here, ${bar.movedOn} moved on, ${bar.lostHere} lost here`
          return (
            <Fragment key={bar.stage}>
              {chip && (
                <div
                  className={`fn-gap${chip.biggestDrop ? ' worst' : ''}`}
                  data-testid="funnel-chip"
                >
                  {chip.label && <span className="fn-chip num">{chip.label}</span>}
                  {chip.biggestDrop && <span className="num">biggest drop</span>}
                </div>
              )}
              <div className="fn-row">
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      type="button"
                      className="fn-bar"
                      style={{
                        width: `${bar.width}%`,
                        background: s.color,
                        color: stageInk(bar.stage),
                      }}
                      onClick={() => navigate('/pipeline')}
                      aria-label={`${detail}. Open the pipeline.`}
                      data-testid="funnel-bar"
                    >
                      <span>{s.name}</span>
                      <span className="num">
                        {bar.reached} · {usdShortWithCurrency(bar.value)}
                      </span>
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="tooltip tooltip-light" side="right" sideOffset={8}>
                      <strong>{s.name}</strong>
                      <div>{deals(bar.reached)} reached this stage</div>
                      {bar.movedOn !== null && (
                        <>
                          <div>{bar.stillHere} still here</div>
                          <div>{bar.movedOn} moved on</div>
                          <div>{bar.lostHere} lost here</div>
                        </>
                      )}
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </div>
            </Fragment>
          )
        })}
      </div>
      <div className="fn-foot">
        <span>Bar width: number of deals</span>
        <span>Value in USD</span>
      </div>
    </section>
  )
}
