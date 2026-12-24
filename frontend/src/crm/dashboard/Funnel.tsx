import * as Tooltip from '@radix-ui/react-tooltip'
import { Fragment } from 'react'
import { Link, useNavigate } from 'react-router'
import { TapDetails } from '../../components/TapDetails'
import { useLayout } from '../../lib/layout'
import { usdShortWithCurrency } from '../../lib/money'
import { funnelView, type FunnelBar } from '../funnel'
import { stage, stageInk } from '../stages'
import type { FunnelCount } from '../types'

const deals = (n: number) => `${n} ${n === 1 ? 'deal' : 'deals'}`

/** On a phone, the longest stage name still fits in a bar this wide, with its figures under it. */
const NARROWEST_ON_SMALL_SCREENS = 65

/** What a bar shows when a mouse hovers over it, or a finger taps it. */
function BarDetails({ bar }: { bar: FunnelBar }) {
  return (
    <>
      <strong>{stage(bar.stage).name}</strong>
      <div>{deals(bar.reached)} reached this stage</div>
      {bar.movedOn !== null && (
        <>
          <div>{bar.stillHere} still here</div>
          <div>{bar.movedOn} moved on</div>
          <div>{bar.lostHere} lost here</div>
        </>
      )}
    </>
  )
}

/**
 * Centred bars for the open stages and Won: the deals that reached each one. Clicking opens the Pipeline. By
 * touch, a tap shows the bar's details, with a link to it.
 */
export function Funnel({ counts }: { counts: FunnelCount[] }) {
  const navigate = useNavigate()
  const small = useLayout() !== 'computer'
  const { bars, chips } = funnelView(counts, small ? NARROWEST_ON_SMALL_SCREENS : undefined)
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
                  <TapDetails
                    label={s.name}
                    onClick={() => navigate('/pipeline')}
                    details={
                      <>
                        <BarDetails bar={bar} />
                        <Link className="tap-link" to="/pipeline">
                          Open the pipeline
                        </Link>
                      </>
                    }
                  >
                    <Tooltip.Trigger asChild>
                      <button
                        type="button"
                        className="fn-bar"
                        style={{
                          width: `${bar.width}%`,
                          background: s.color,
                          color: stageInk(bar.stage),
                        }}
                        aria-label={`${detail}. Open the pipeline.`}
                        data-testid="funnel-bar"
                      >
                        <span>{s.name}</span>
                        <span className="num">
                          {bar.reached} · {usdShortWithCurrency(bar.value)}
                        </span>
                      </button>
                    </Tooltip.Trigger>
                  </TapDetails>
                  <Tooltip.Portal>
                    <Tooltip.Content className="tooltip tooltip-light" side="right" sideOffset={8}>
                      <BarDetails bar={bar} />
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
