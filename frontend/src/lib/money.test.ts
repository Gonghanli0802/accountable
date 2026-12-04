import { describe, expect, it } from 'vitest'
import { usd, usdBare, usdShort, usdShortWithCurrency } from './money'

describe('usd', () => {
  it('writes whole dollars with the currency', () => {
    expect(usd(48000)).toBe('$48,000 USD')
  })
  it('writes zero', () => {
    expect(usd(0)).toBe('$0 USD')
  })
  it('puts commas in large values', () => {
    expect(usd(100000000)).toBe('$100,000,000 USD')
    expect(usd(1234567)).toBe('$1,234,567 USD')
  })
  it('rounds to the dollar', () => {
    expect(usd(221050.4)).toBe('$221,050 USD')
  })
  it('can leave the currency off for a figure with USD under it', () => {
    expect(usdBare(54000)).toBe('$54,000')
  })
})

describe('usdShort', () => {
  it('shortens thousands and millions for chart ticks', () => {
    expect(usdShort(40000)).toBe('$40k')
    expect(usdShort(1200000)).toBe('$1.2M')
    expect(usdShort(0)).toBe('$0')
    expect(usdShort(900)).toBe('$900')
    expect(usdShort(2500)).toBe('$2.5k')
    expect(usdShort(611000)).toBe('$611k')
  })
  it('moves up a unit instead of writing 1000 of the one below', () => {
    expect(usdShort(999_499)).toBe('$999k')
    expect(usdShort(999_500)).toBe('$1M')
    expect(usdShort(999_999_999)).toBe('$1B')
    expect(usdShort(-999_500)).toBe('-$1M')
  })
  it('adds the currency for column totals and funnel bars', () => {
    expect(usdShortWithCurrency(96000)).toBe('$96k USD')
    expect(usdShortWithCurrency(0)).toBe('$0 USD')
  })
})
