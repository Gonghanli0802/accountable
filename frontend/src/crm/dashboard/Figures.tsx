import type { CSSProperties } from 'react'
import { format, parseISO, subMonths } from 'date-fns'
import { formatShortDate } from '../../lib/dates'
import { usd, usdBare } from '../../lib/money'
import type { Dashboard } from '../types'

/**
 * A figure in full. Its length sets how small the phone and tablet layouts draw it, so that it fits
 * on one line however large it is (small-screens.css).
 */
function Value({ children }: { children: string }) {
  return (
    <div className="v num" style={{ '--characters': children.length } as CSSProperties}>
      {children}
    </div>
  )
}

export function Figures({ figures, today }: { figures: Dashboard['figures']; today: string }) {
  const lastMonth = format(subMonths(parseISO(today), 1), 'MMMM')
  const change = figures.revenue_won_this_month - figures.revenue_won_last_month
  const overdue = figures.overdue_follow_ups
  return (
    <section className="panel figs" aria-label="Figures">
      <div className="fig" data-testid="figure-revenue-won">
        <div className="l">Revenue won this month</div>
        <Value>{usdBare(figures.revenue_won_this_month)}</Value>
        <div className="u num">USD</div>
        <div className="n">
          {change === 0 ? (
            <>Same as {lastMonth}</>
          ) : (
            <>
              <span className={change > 0 ? 'up' : 'down'}>
                {change > 0 ? '↑' : '↓'} {usd(Math.abs(change))}
              </span>{' '}
              on {lastMonth}
            </>
          )}
        </div>
      </div>
      <div className="fig" data-testid="figure-open-pipeline">
        <div className="l">Open pipeline</div>
        <Value>{usdBare(figures.open_pipeline)}</Value>
        <div className="u num">USD</div>
        <div className="n">
          {figures.open_deal_count} open {figures.open_deal_count === 1 ? 'deal' : 'deals'}
        </div>
      </div>
      <div className="fig" data-testid="figure-expected-revenue">
        <div className="l">Expected revenue</div>
        <Value>{usdBare(figures.expected_revenue)}</Value>
        <div className="u num">USD</div>
        <div className="n">Value × probability of close</div>
      </div>
      <div className={`fig${overdue > 0 ? ' alert' : ''}`} data-testid="figure-overdue">
        <div className="l">Overdue follow-ups</div>
        <Value>{String(overdue)}</Value>
        <div className="u">&nbsp;</div>
        <div className="n">
          {overdue > 0 && figures.oldest_overdue
            ? `Oldest from ${formatShortDate(figures.oldest_overdue)}`
            : 'Nothing overdue'}
        </div>
      </div>
    </section>
  )
}
