import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { usd, usdShort } from '../../lib/money'
import type { MonthRow } from '../months'
import { chartAnimation } from './motion'
import { useHideOnTapElsewhere } from './useHideOnTapElsewhere'

function RevenueTip({ active, payload }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload as MonthRow
  return (
    <div className="chart-tip">
      <div className="caption">{row.longLabel}</div>
      <div className="num">{usd(row.revenue)}</div>
    </div>
  )
}

/** Revenue won in each of the last six months, with months that had no wins at zero. */
export function RevenueChart({ rows }: { rows: MonthRow[] }) {
  const chartBox = useHideOnTapElsewhere()
  const empty = rows.every((r) => r.revenue === 0)
  return (
    <section className="panel" aria-label="Revenue won">
      <div className="panel-head">
        <h2>Revenue won</h2>
        <span className="caption">Last six months</span>
      </div>
      <div
        ref={chartBox}
        className="chart-box"
        style={{ height: 210 }}
        role="img"
        aria-label={`Revenue won by month: ${rows.map((r) => `${r.longLabel} ${usd(r.revenue)}`).join(', ')}`}
      >
        <ResponsiveContainer
          width="100%"
          height={210}
          initialDimension={{ width: 560, height: 210 }}
        >
          <AreaChart data={rows} margin={{ top: 10, right: 16, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--chart-fill)" stopOpacity={0.28} />
                <stop offset="1" stopColor="var(--chart-fill)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: 'var(--ink-2)' }}
            />
            <YAxis
              tickFormatter={(v: number) => usdShort(v)}
              tickLine={false}
              axisLine={false}
              width={64}
              tick={{ fontSize: 12, fill: 'var(--ink-2)' }}
              domain={empty ? [0, 40000] : [0, 'auto']}
              ticks={empty ? [0, 10000, 20000, 30000, 40000] : undefined}
              label={{
                value: 'Revenue (USD)',
                angle: -90,
                position: 'insideLeft',
                offset: 0,
                style: { fontSize: 12, fill: 'var(--ink-2)', textAnchor: 'middle' },
              }}
            />
            <Tooltip content={<RevenueTip />} cursor={{ stroke: 'var(--outline)' }} />
            <Area
              type="linear"
              dataKey="revenue"
              stroke="var(--green-dark)"
              strokeWidth={2.5}
              fill="url(#revenue-fill)"
              dot={{ r: 4, fill: 'var(--green-dark)', stroke: 'var(--panel)', strokeWidth: 2 }}
              activeDot={{
                r: 6,
                fill: 'var(--green-dark)',
                stroke: 'var(--panel)',
                strokeWidth: 2,
              }}
              label={(props: {
                x?: number | string
                y?: number | string
                index?: number
                value?: unknown
              }) => {
                // As in mockup 4: this month's figure, written up and to the left of its point.
                const value = Number(props.value)
                if (props.index !== rows.length - 1 || !(value > 0)) return <g />
                const x = Number(props.x)
                const y = Number(props.y)
                return (
                  <text
                    x={x - 8}
                    y={y < 24 ? y + 20 : y - 12}
                    textAnchor="end"
                    className="chart-direct"
                  >
                    {usd(value)}
                  </text>
                )
              }}
              {...chartAnimation()}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {empty && <p className="chart-note">No deals won in the last six months</p>}
    </section>
  )
}
