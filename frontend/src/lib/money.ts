const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** Money in figures, cards, tables and forms: `$48,000 USD`. */
export function usd(value: number): string {
  return `$${whole.format(Math.round(value))} USD`
}

/** Money without the currency, for places where "USD" sits on its own line under the figure. */
export function usdBare(value: number): string {
  return `$${whole.format(Math.round(value))}`
}

/** Short money for chart ticks and column totals: `$40k`, `$1.2M`. The currency is in the axis title. */
export function usdShort(value: number): string {
  const n = Math.round(value)
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000)}M`
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000)}k`
  return `${sign}$${abs}`
}

function trim(n: number): string {
  return n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10)
}
