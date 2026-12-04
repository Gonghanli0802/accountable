const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** Money in figures, cards, tables and forms: `$48,000 USD`. */
export function usd(value: number): string {
  return `$${whole.format(Math.round(value))} USD`
}

/** Money without the currency, for places where "USD" sits on its own line under the figure. */
export function usdBare(value: number): string {
  return `$${whole.format(Math.round(value))}`
}

const UNITS = [
  { size: 1_000, suffix: 'k' },
  { size: 1_000_000, suffix: 'M' },
  { size: 1_000_000_000, suffix: 'B' },
]

/** Short money for chart ticks: `$40k`, `$1.2M`. The currency is in the axis title. */
export function usdShort(value: number): string {
  const n = Math.round(value)
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs < 1_000) return `${sign}$${abs}`
  let unit = 0
  while (unit + 1 < UNITS.length && abs >= UNITS[unit + 1].size) unit += 1
  let figure = trim(abs / UNITS[unit].size)
  // $999,500 rounds to "1000" thousands, which reads better as $1M.
  if (Number(figure) >= 1000 && unit + 1 < UNITS.length) {
    unit += 1
    figure = trim(abs / UNITS[unit].size)
  }
  return `${sign}$${figure}${UNITS[unit].suffix}`
}

/** Short money with its currency, for column totals and funnel bars: `$96k USD`. */
export function usdShortWithCurrency(value: number): string {
  return `${usdShort(value)} USD`
}

function trim(n: number): string {
  return n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10)
}
