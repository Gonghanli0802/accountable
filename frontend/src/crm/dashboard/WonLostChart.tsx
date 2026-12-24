import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { MonthRow } from '../months'
import { chartAnimation } from './motion'
import { useHideOnTapElsewhere } from './useHideOnTapElsewhere'

const WON = 'var(--green)'
const LOST = 'var(--muted)'

function WonLostTip({ active, payload }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload as MonthRow
  return (
    <div className="chart-tip">
      <div className="caption">{row.longLabel}</div>
      <div className="num">
        {row.won} won · {row.lost} lost
      </div>
    </div>
  )
}

/** Deals won and lost in each of the same six months, side by side. */
export function WonLostChart({ rows }: { rows: MonthRow[] }) {
  const chartBox = useHideOnTapElsewhere()
  const empty = rows.every((r) => r.won === 0 && r.lost === 0)
  return (
    <section className="panel" aria-label="Deals won and lost">
      <div className="panel-head">
        <h2>Deals won and lost</h2>
        <div className="legend" aria-hidden="true">
          <span>
            <i style={{ background: WON }} />
            Won
          </span>
          <span>
            <i style={{ background: LOST }} />
            Lost
          </span>
        </div>
      </div>
      <div
        ref={chartBox}
        className="chart-box"
        style={{ height: 190 }}
        role="img"
        aria-label={`Deals won and lost by month: ${rows.map((r) => `${r.longLabel} ${r.won} won, ${r.lost} lost`).join('; ')}`}
      >
        <ResponsiveContainer
          width="100%"
          height={190}
          initialDimension={{ width: 560, height: 190 }}
        >
          <BarChart data={rows} margin={{ top: 10, right: 16, bottom: 0, left: 8 }} barGap={2}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: 'var(--ink-2)' }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={64}
              tick={{ fontSize: 12, fill: 'var(--ink-2)' }}
              domain={[0, (max: number) => Math.max(2, Math.ceil(max))]}
              label={{
                value: 'Deals',
                angle: -90,
                position: 'insideLeft',
                offset: 0,
                style: { fontSize: 12, fill: 'var(--ink-2)', textAnchor: 'middle' },
              }}
            />
            <Tooltip content={<WonLostTip />} cursor={{ fill: 'var(--soft)' }} />
            <Bar
              dataKey="won"
              name="Won"
              fill={WON}
              radius={[4, 4, 0, 0]}
              maxBarSize={14}
              {...chartAnimation()}
            />
            <Bar
              dataKey="lost"
              name="Lost"
              fill={LOST}
              radius={[4, 4, 0, 0]}
              maxBarSize={14}
              {...chartAnimation()}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {empty && <p className="chart-note">No deals won or lost in the last six months</p>}
    </section>
  )
}
